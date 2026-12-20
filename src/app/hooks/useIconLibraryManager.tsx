import { useState, type ChangeEvent } from 'react'
import { Modal } from 'antd'
import type { MessageInstance } from 'antd/es/message/interface'
import type { ExportViewModel } from '../../domain/config/prepareFuxaConfigExport'
import type { ParsedFuxaConfig } from '../../domain/config/types'
import { getIconLibrary, type IconLibraryEntry, type MultiStateIconSet } from '../../domain/icons/iconLibrary'
import { generateId } from '../../domain/ids'
import { getErrorMessage } from '../../domain/shared/getErrorMessage'
import { isRecord } from '../../domain/shared/isRecord'
import { parseSvg } from '../../domain/svg/parseSvg'
import type { GeneratedComponent } from '../../domain/svg/validateGeneratedView'
import type { IndexedTag } from '../../domain/tags/index'
import {
  addIconLibraryEntry,
  addMultiStateIconState,
  createIconLibraryExport,
  findIconLibrarySvgUsages,
  findIconLibraryUsages,
  importIconLibrary,
  moveMultiStateIconState,
  removeIconLibraryEntry,
  removeMultiStateIconState,
} from '../../features/icons/iconLibraryManagement'
import { collectUsedIds } from '../../features/tags/createViewComponents'
import {
  IconLibraryDialog,
  type IconAddDraft,
  type MultiStateIconDraft,
} from '../../ui/icons/IconLibraryDialog'
import { MultiStateIconDialog } from '../../ui/icons/MultiStateIconDialog'

function applyMultiStateIconChange(
  models: Map<string, ExportViewModel>,
  modifiedViewIds: ReadonlySet<string>,
  iconSetId: string,
  mapComponent: (component: GeneratedComponent) => GeneratedComponent,
): { nextModels: Map<string, ExportViewModel>; modifiedIds: Set<string> } {
  const modifiedIds = new Set(modifiedViewIds)
  const nextModels = new Map<string, ExportViewModel>()
  for (const [viewId, model] of models) {
    const hasSet = model.components.some((component) =>
      component.managed !== false && component.multiIconSetId === iconSetId)
    if (hasSet) modifiedIds.add(viewId)
    nextModels.set(viewId, {
      ...model,
      components: model.components.map((component) => (
        component.managed === false || component.multiIconSetId !== iconSetId
          ? component
          : mapComponent(component)
      )),
    })
  }
  return { nextModels, modifiedIds }
}

export interface UseIconLibraryManagerOptions {
  config: ParsedFuxaConfig | null
  models: Map<string, ExportViewModel>
  modifiedViewIds: ReadonlySet<string>
  tags: IndexedTag[]
  iconLibrary: IconLibraryEntry[]
  viewNameById: ReadonlyMap<string, string>
  messageApi: MessageInstance
  commitDocumentEdit: (
    base: ParsedFuxaConfig,
    nextRaw: ParsedFuxaConfig['rawConfig'],
    nextModels?: Map<string, ExportViewModel>,
    nextModifiedViewIds?: Set<string>,
  ) => void
}

export function useIconLibraryManager({
  config,
  models,
  modifiedViewIds,
  tags,
  iconLibrary,
  viewNameById,
  messageApi,
  commitDocumentEdit,
}: UseIconLibraryManagerOptions) {
  const [iconLibraryOpen, setIconLibraryOpen] = useState(false)
  const [editingMultiStateIconId, setEditingMultiStateIconId] = useState('')
  const [multiStateAddDrafts, setMultiStateAddDrafts] = useState<
    Record<string, MultiStateIconDraft>
  >({})
  const editingMultiStateIcon = iconLibrary.find((icon): icon is MultiStateIconSet =>
    icon.type === 'multi-state' && icon.id === editingMultiStateIconId)

  function openIconLibrary() {
    setIconLibraryOpen(true)
  }

  async function handleAddIcon(draft: IconAddDraft): Promise<boolean> {
    if (!config) return false
    try {
      const stateNames = draft.type === 'multi-state'
        ? draft.multiStateDrafts.map((state) => state.name.trim())
        : []
      const files = draft.type === 'single'
        ? draft.singleFile ? [draft.singleFile] : []
        : draft.type === 'pair'
          ? [draft.normalFile, draft.alarmFile].filter((file): file is File => file !== null)
          : [draft.normalFile, ...draft.multiStateDrafts.map((state) => state.file)]
            .filter((file): file is File => file !== null)
      const images = await Promise.all(files.map(async (file) => (
        new Uint8Array(await file.arrayBuffer())
      )))
      const nextConfig = addIconLibraryEntry(
        config.rawConfig,
        draft.name,
        draft.type,
        images,
        window.crypto,
        stateNames,
      )
      commitDocumentEdit(config, nextConfig)
      messageApi.success('已新增圖示。')
      return true
    } catch (error) {
      messageApi.error(`新增圖示失敗：${getErrorMessage(error)}`)
      return false
    }
  }

  function handleExportIconLibrary() {
    try {
      const contents = `${JSON.stringify(createIconLibraryExport(iconLibrary), null, 2)}\n`
      const blob = new Blob([contents], { type: 'application/json;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = '圖示庫.json'
      link.hidden = true
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 0)
      messageApi.success('已匯出圖示庫 JSON。')
    } catch (error) {
      messageApi.error(`圖示庫匯出失敗：${getErrorMessage(error)}`)
    }
  }

  async function handleImportIconLibrary(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file || !config) return
    try {
      const input: unknown = JSON.parse(await file.text())
      const nextConfig = importIconLibrary(config.rawConfig, input)
      const importedCount = getIconLibrary(nextConfig).length - iconLibrary.length
      commitDocumentEdit(config, nextConfig)
      messageApi.success(`已匯入 ${importedCount} 個圖示。`)
    } catch (error) {
      messageApi.error(`圖示庫匯入失敗：${getErrorMessage(error)}`)
    }
  }

  function handleRemoveIcon(iconId: string) {
    if (!config) return
    try {
      const viewNames = new Map(config.views.map((view) => [view.id, view.name]))
      const tagNames = new Map(tags.map((tag) => [tag.id, tag.name]))
      const usages = [
        ...findIconLibraryUsages(iconLibrary, models, viewNames, tagNames, iconId),
        ...findIconLibrarySvgUsages(iconLibrary, config.rawConfig, iconId, DOMParser),
      ]
      if (usages.length) {
        messageApi.error(`此圖示仍被使用，無法刪除：${usages.join('、')}`)
        return
      }
      Modal.confirm({
        title: '確定刪除此圖示？',
        content: '此操作可使用「復原」還原。',
        okText: '刪除',
        okButtonProps: { danger: true },
        cancelText: '取消',
        onOk() {
          try {
            const nextConfig = removeIconLibraryEntry(config.rawConfig, iconId, usages)
            commitDocumentEdit(config, nextConfig)
            messageApi.success('已刪除圖示。')
          } catch (error) {
            messageApi.error(`刪除圖示失敗：${getErrorMessage(error)}`)
          }
        },
      })
    } catch (error) {
      messageApi.error(`刪除圖示失敗：${getErrorMessage(error)}`)
    }
  }

  function handleMoveMultiStateIconState(
    iconSetId: string,
    stateKey: string,
    direction: -1 | 1,
  ) {
    if (!config) return
    try {
      const nextConfig = moveMultiStateIconState(config.rawConfig, iconSetId, stateKey, direction)
      const nextIcon = getIconLibrary(nextConfig).find((icon) =>
        icon.type === 'multi-state' && icon.id === iconSetId)
      if (!nextIcon || nextIcon.type !== 'multi-state') {
        throw new Error('找不到更新後的多狀態圖示組。')
      }
      const { nextModels, modifiedIds } = applyMultiStateIconChange(
        models,
        modifiedViewIds,
        iconSetId,
        (component) => {
          const bindings = component.multiStateBindings ?? []
          const orderedBindings = nextIcon.states.flatMap((state) => {
            const binding = bindings.find((candidate) => candidate.stateKey === state.key)
            return binding ? [binding] : []
          })
          return {
            ...component,
            multiStateBindings: orderedBindings,
            tagId: orderedBindings[0]?.tagId ?? '',
          }
        },
      )
      commitDocumentEdit(config, nextConfig, nextModels, modifiedIds)
    } catch (error) {
      messageApi.error(`調整狀態優先順序失敗：${getErrorMessage(error)}`)
    }
  }

  async function handleAddMultiStateIconState(iconSetId: string) {
    if (!config) return
    const draft = multiStateAddDrafts[iconSetId]
    if (!draft?.file) {
      messageApi.warning('請選擇狀態圖片。')
      return
    }
    try {
      const bytes = new Uint8Array(await draft.file.arrayBuffer())
      const nextConfig = addMultiStateIconState(
        config.rawConfig,
        iconSetId,
        draft.name,
        bytes,
        window.crypto,
      )
      const nextIcon = getIconLibrary(nextConfig).find((icon) =>
        icon.type === 'multi-state' && icon.id === iconSetId)
      if (!nextIcon || nextIcon.type !== 'multi-state') {
        throw new Error('找不到更新後的多狀態圖示組。')
      }
      const newState = nextIcon.states[nextIcon.states.length - 1]
      if (!newState) throw new Error('新增的狀態資料不完整。')
      const usedIds = collectUsedIds(config.rawConfig, models, DOMParser, '無法新增狀態')
      const { nextModels, modifiedIds } = applyMultiStateIconChange(
        models,
        modifiedViewIds,
        iconSetId,
        (component) => ({
          ...component,
          multiStateBindings: [
            ...(component.multiStateBindings ?? []),
            {
              stateKey: newState.key,
              iconId: newState.asset.id,
              tagId: '',
              shapeId: generateId('SHE', usedIds, window.crypto),
            },
          ],
        }),
      )
      commitDocumentEdit(config, nextConfig, nextModels, modifiedIds)
      setMultiStateAddDrafts((current) => ({ ...current, [iconSetId]: { name: '', file: null } }))
      messageApi.success('已新增狀態；請在使用此圖示組的元件中綁定 Boolean Tag。')
    } catch (error) {
      messageApi.error(`新增狀態失敗：${getErrorMessage(error)}`)
    }
  }

  function handleRemoveMultiStateIconState(iconSetId: string, stateKey: string) {
    if (!config) return
    try {
      const usages: string[] = []
      for (const [viewId, model] of models) {
        for (const component of model.components) {
          if (component.managed === false
              || component.multiIconSetId !== iconSetId
              || !component.multiStateBindings?.some((binding) => binding.stateKey === stateKey)) continue
          usages.push(`「${viewNameById.get(viewId) || viewId}」的 ${
            component.label || `元件 #${component.seq}`
          }`)
        }
      }
      for (const view of config.rawConfig.hmi.views) {
        if (!isRecord(view) || typeof view.svgcontent !== 'string') continue
        const doc = parseSvg(view.svgcontent, DOMParser)
        const used = Array.from(doc.getElementsByTagName('*')).some((node) =>
          node.getAttribute('data-fuxa-icon-set-id') === iconSetId
          && node.getAttribute('data-fuxa-state-key') === stateKey)
        if (used) {
          usages.push(`「${typeof view.name === 'string' ? view.name : String(view.id || '未知 View')}」的 SVG 元件`)
        }
      }
      const nextConfig = removeMultiStateIconState(
        config.rawConfig,
        iconSetId,
        stateKey,
        usages,
      )
      commitDocumentEdit(config, nextConfig)
      messageApi.success('已刪除多狀態圖示定義。')
    } catch (error) {
      messageApi.error(`刪除狀態失敗：${getErrorMessage(error)}`)
    }
  }

  const iconLibraryDialogs = (
    <>
      <IconLibraryDialog
        open={iconLibraryOpen}
        onClose={() => setIconLibraryOpen(false)}
        canEdit={Boolean(config)}
        iconLibrary={iconLibrary}
        onExport={handleExportIconLibrary}
        onImport={handleImportIconLibrary}
        onAddIcon={handleAddIcon}
        onRemoveIcon={handleRemoveIcon}
        onEditMultiStateIcon={setEditingMultiStateIconId}
      />
      <MultiStateIconDialog
        icon={editingMultiStateIcon}
        addDrafts={multiStateAddDrafts}
        setAddDrafts={setMultiStateAddDrafts}
        onClose={() => setEditingMultiStateIconId('')}
        onMoveState={handleMoveMultiStateIconState}
        onRemoveState={handleRemoveMultiStateIconState}
        onAddState={handleAddMultiStateIconState}
      />
    </>
  )

  return {
    iconLibraryDialogs,
    openIconLibrary,
  }
}
