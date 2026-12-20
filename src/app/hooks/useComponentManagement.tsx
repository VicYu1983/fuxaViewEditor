import { useState } from 'react'
import { Modal } from 'antd'
import type { MessageInstance } from 'antd/es/message/interface'
import type { ExportViewModel } from '../../domain/config/prepareFuxaConfigExport'
import type { GridSettings, FuxaViewSummary, ParsedFuxaConfig } from '../../domain/config/types'
import type { IconLibraryEntry } from '../../domain/icons/iconLibrary'
import { generateId } from '../../domain/ids'
import { roundToTenth } from '../../domain/layout/floorPlanViews'
import type { GeneratedComponent } from '../../domain/svg/validateGeneratedView'
import { isBooleanTag, isCoilTag, type IndexedTag } from '../../domain/tags/index'
import { buildViewTargetOptions } from '../../domain/views/viewTargetOptions'
import {
  updateComponentGraphic,
} from '../../features/icons/componentGraphics'
import { collectUsedIds } from '../../features/tags/createViewComponents'
import {
  findEditableTargetView,
  planComponentsMove,
} from '../../features/views/moveComponentsBetweenViews'
import { moveManagedComponent } from '../../features/views/moveManagedComponent'
import { getErrorMessage } from '../../domain/shared/getErrorMessage'
import { BatchMoveDialog, type BatchMoveItem } from '../../ui/view/BatchMoveDialog'
import { ComponentMoveDialog } from '../../ui/view/ComponentMoveDialog'

export interface UseComponentManagementOptions {
  config: ParsedFuxaConfig | null
  models: Map<string, ExportViewModel>
  modifiedViewIds: ReadonlySet<string>
  tags: IndexedTag[]
  iconLibrary: IconLibraryEntry[]
  selectedView: FuxaViewSummary | undefined
  selectedModel: ExportViewModel | undefined
  viewNameById: ReadonlyMap<string, string>
  messageApi: MessageInstance
  replaceDocument: (
    document: ParsedFuxaConfig,
    nextModels: Map<string, ExportViewModel>,
    nextModifiedViewIds?: Set<string>,
  ) => void
  editView: (viewId: string, model: ExportViewModel) => void
  setSelectedViewId: (viewId: string) => void
}

export function useComponentManagement({
  config,
  models,
  modifiedViewIds,
  tags,
  iconLibrary,
  selectedView,
  selectedModel,
  viewNameById,
  messageApi,
  replaceDocument,
  editView,
  setSelectedViewId,
}: UseComponentManagementOptions) {
  const [componentMoveSource, setComponentMoveSource] = useState<{
    viewId: string
    componentKey: string
  } | null>(null)
  const [componentMoveTargetId, setComponentMoveTargetId] = useState('')
  const [batchMoveDialogOpen, setBatchMoveDialogOpen] = useState(false)
  const [batchMoveSelection, setBatchMoveSelection] = useState<Set<string>>(new Set())

  function handleRemoveComponent(viewId: string, key: string) {
    Modal.confirm({
      title: '刪除此元件？',
      content: '匯出時會從 View 的 SVG 和 items 一併移除。',
      okText: '刪除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk() {
        const model = models.get(viewId)
        if (!model) return
        const component = model.components.find((item) => item.key === key)
        if (!component || component.managed === false) return
        editView(viewId, {
          ...model,
          components: model.components.filter((item) => item.key !== key),
        })
      },
    })
  }

  function handleMoveComponent(viewId: string, key: string, direction: -1 | 1) {
    const model = models.get(viewId)
    if (!model) return
    const nextComponents = moveManagedComponent(
      model.components,
      key,
      direction,
      new Map(tags.map((tag) => [tag.id, tag] as const)),
    )
    if (nextComponents.every((component, index) => component === model.components[index])) return
    editView(viewId, { ...model, components: nextComponents })
  }

  function resolveMoveTargetView(excludeViewId: string) {
    const targetView = config
      ? findEditableTargetView(config.views, excludeViewId, models)
      : undefined
    if (!targetView) messageApi.info('沒有其他可編輯的 View 可移動元件。')
    return targetView
  }

  function openComponentMoveDialog(viewId: string, componentKey: string) {
    const targetView = resolveMoveTargetView(viewId)
    if (!targetView) return
    setComponentMoveSource({ viewId, componentKey })
    setComponentMoveTargetId(targetView.id || targetView.key)
  }

  function openBatchMoveDialog(viewId: string) {
    const targetView = resolveMoveTargetView(viewId)
    if (!targetView) return
    setBatchMoveSelection(new Set())
    setComponentMoveTargetId(targetView.id || targetView.key)
    setBatchMoveDialogOpen(true)
  }

  function moveComponentsToView(
    sourceViewId: string,
    componentKeys: readonly string[],
    targetViewId: string,
  ): boolean {
    if (!config || !componentKeys.length || !targetViewId) return false
    const plan = planComponentsMove({
      models,
      modifiedViewIds,
      sourceViewId,
      componentKeys,
      targetViewId,
      randomValues: window.crypto,
    })
    if (!plan.ok) {
      messageApi.error(plan.error)
      return false
    }
    replaceDocument(config, plan.models, plan.modifiedViewIds)
    setSelectedViewId(targetViewId)
    const targetName = viewNameById.get(targetViewId) || targetViewId
    messageApi.success(`已將 ${plan.movedCount} 個元件移動至 View「${targetName}」。`)
    return true
  }

  function handleMoveComponentToView() {
    if (!config || !componentMoveSource || !componentMoveTargetId) return
    const { viewId: sourceViewId, componentKey } = componentMoveSource
    const component = models.get(sourceViewId)?.components.find((item) =>
      item.key === componentKey && item.managed !== false)
    if (!component) {
      messageApi.error('找不到要移動的受管理元件。')
      return
    }
    if (moveComponentsToView(sourceViewId, [componentKey], componentMoveTargetId)) {
      setComponentMoveSource(null)
      setComponentMoveTargetId('')
    }
  }

  function handleUpdateComponent(
    viewId: string,
    key: string,
    update: Partial<Pick<
      GeneratedComponent,
      | 'label' | 'tagId' | 'palette' | 'template' | 'iconId'
      | 'normalIconId' | 'alarmIconId' | 'alarmShapeId' | 'invertIconState'
      | 'multiIconSetId' | 'multiStateBindings'
    >>,
  ) {
    const model = models.get(viewId)
    if (!model) return
    const component = model.components.find((item) => item.key === key)
    if (!component || component.managed === false) return
    if (component.template === 'switch' && update.tagId) {
      const tag = tags.find((candidate) => candidate.id === update.tagId)
      if (!tag || !isCoilTag(tag) || !isBooleanTag(tag)) {
        messageApi.warning('Switch 只能綁定 Boolean Coil Tag。')
        return
      }
    }

    editView(viewId, {
      ...model,
      components: model.components.map((item) => (
        item.key === key ? { ...item, ...update } : item
      )),
    })
  }

  function handleUpdateGraphic(viewId: string, component: GeneratedComponent, value: string) {
    const model = models.get(viewId)
    if (!model || !config) return
    try {
      if (value.startsWith('pair:')
          && !isBooleanTag(tags.find((tag) => tag.id === component.tagId))) {
        messageApi.warning('正常／告警圖示組需要綁定 Boolean Tag，請先變更 Tag 型別。')
        return
      }
      if (value.startsWith('multi:')
          && !isBooleanTag(tags.find((tag) => tag.id === component.tagId))) {
        messageApi.warning('多狀態圖示組需要 Boolean Tag，請先選擇 Boolean Tag。')
        return
      }
      const usedIds = collectUsedIds(config.rawConfig, models, DOMParser, '無法更新元件圖形')
      const updated = updateComponentGraphic(
        component,
        value,
        iconLibrary,
        () => generateId('SHE', usedIds, window.crypto),
      )
      if (updated === component
          || (updated.template === component.template
            && updated.iconId === component.iconId
            && updated.normalIconId === component.normalIconId
            && updated.alarmIconId === component.alarmIconId
            && updated.multiIconSetId === component.multiIconSetId
            && JSON.stringify(updated.multiStateBindings) ===
              JSON.stringify(component.multiStateBindings))) return
      editView(viewId, {
        ...model,
        components: model.components.map((item) => (
          item.key === component.key ? updated : item
        )),
      })
    } catch (error) {
      messageApi.error(`更新元件圖形失敗：${getErrorMessage(error)}`)
    }
  }

  function handleUpdateMultiStateBinding(
    viewId: string,
    component: GeneratedComponent,
    stateKey: string,
    tagId: string,
  ) {
    const bindings = component.multiStateBindings ?? []
    const binding = bindings.find((candidate) => candidate.stateKey === stateKey)
    if (!binding) return
    const selectedTag = tags.find((tag) => tag.id === tagId)
    if (tagId && (!selectedTag || !isBooleanTag(selectedTag))) {
      messageApi.warning('多狀態規則只能綁定 Boolean Tag。')
      return
    }
    if (tagId && bindings.some(
      (candidate) => candidate.stateKey !== stateKey && candidate.tagId === tagId,
    )) {
      messageApi.warning('同一元件的多個狀態不能重複使用相同的 Tag。')
      return
    }
    const nextBindings = bindings.map((candidate) => (
      candidate.stateKey === stateKey ? { ...candidate, tagId } : candidate
    ))
    handleUpdateComponent(viewId, component.key, {
      multiStateBindings: nextBindings,
      tagId: nextBindings[0]?.tagId ?? '',
    })
  }

  function handleUpdateGrid(
    viewId: string,
    update: Partial<GridSettings>,
  ) {
    const model = models.get(viewId)
    if (!model) return
    editView(viewId, {
      ...model,
      grid: { ...model.grid, ...update },
    })
  }

  function handleUpdateFloorPlan(viewId: string, floorPlan: boolean) {
    const model = models.get(viewId)
    if (!model) return
    editView(viewId, { ...model, floorPlan })
  }

  function handleMoveFloorTag(viewId: string, tagId: string, dx: number, dy: number) {
    const model = models.get(viewId)
    if (!model) return
    const offsets = model.floorPlanTagOffsets ?? {}
    const current = offsets[tagId] ?? { dx: 0, dy: 0 }
    editView(viewId, {
      ...model,
      floorPlanTagOffsets: {
        ...offsets,
        [tagId]: {
          dx: roundToTenth(current.dx + dx),
          dy: roundToTenth(current.dy + dy),
        },
      },
    })
  }

  const batchMoveItems: BatchMoveItem[] = (selectedModel?.components ?? [])
    .filter((component) => component.managed !== false)
    .map((component) => {
      const tagName = tags.find((tag) => tag.id === component.tagId)?.name
      return {
        key: component.key,
        label: `${component.label || tagName || '未命名元件'}${tagName ? ` · ${tagName}` : ''}`,
      }
    })

  const componentMoveDialogs = (
    <>
      <ComponentMoveDialog
        open={componentMoveSource !== null}
        targetOptions={buildViewTargetOptions(config?.views ?? [], models, componentMoveSource?.viewId)}
        targetId={componentMoveTargetId}
        onTargetChange={setComponentMoveTargetId}
        onCancel={() => {
          setComponentMoveSource(null)
          setComponentMoveTargetId('')
        }}
        onOk={handleMoveComponentToView}
      />
      <BatchMoveDialog
        open={batchMoveDialogOpen}
        items={batchMoveItems}
        selectedKeys={batchMoveSelection}
        onToggleItem={(key, checked) => {
          setBatchMoveSelection((current) => {
            const next = new Set(current)
            if (checked) next.add(key)
            else next.delete(key)
            return next
          })
        }}
        targetOptions={buildViewTargetOptions(config?.views ?? [], models, selectedView?.id)}
        targetId={componentMoveTargetId}
        onTargetChange={setComponentMoveTargetId}
        onCancel={() => {
          setBatchMoveDialogOpen(false)
          setBatchMoveSelection(new Set())
          setComponentMoveTargetId('')
        }}
        onOk={() => {
          if (!selectedView) return
          const moved = moveComponentsToView(
            selectedView.id,
            [...batchMoveSelection],
            componentMoveTargetId,
          )
          if (moved) {
            setBatchMoveDialogOpen(false)
            setBatchMoveSelection(new Set())
            setComponentMoveTargetId('')
          }
        }}
      />
    </>
  )

  return {
    componentMoveDialogs,
    handleRemoveComponent,
    handleMoveComponent,
    openComponentMoveDialog,
    openBatchMoveDialog,
    handleUpdateComponent,
    handleUpdateGraphic,
    handleUpdateMultiStateBinding,
    handleUpdateGrid,
    handleUpdateFloorPlan,
    handleMoveFloorTag,
  }
}
