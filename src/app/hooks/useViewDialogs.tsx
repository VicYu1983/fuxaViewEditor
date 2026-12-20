import { useMemo, useState } from 'react'
import { Modal } from 'antd'
import type { MessageInstance } from 'antd/es/message/interface'
import { createBrowserSvgDeps } from '../lib/browserSvgDeps'
import type { ExportViewModel } from '../../domain/config/prepareFuxaConfigExport'
import type { FuxaViewSummary, ParsedFuxaConfig } from '../../domain/config/types'
import type { IconLibraryEntry } from '../../domain/icons/iconLibrary'
import { getFloorGroupFrameSettings } from '../../domain/layout/floorGroupFrame'
import { getErrorMessage } from '../../domain/shared/getErrorMessage'
import { isRecord } from '../../domain/shared/isRecord'
import type { IndexedTag } from '../../domain/tags/index'
import {
  BA_DISCONNECT_VIEW_NAME,
  findBaDisconnectIcon,
  resolveBaDisconnectStationTags,
} from '../../domain/views/baDisconnectView'
import { getViewBackgroundInputColor, updateAllViewBackgrounds } from '../../domain/views/viewBackground'
import { getViewSize, updateAllViewSizes } from '../../domain/views/viewSize'
import {
  getViewTitleLabelSettings,
  updateAllViewTitleLabels,
} from '../../domain/views/viewTitleLabel'
import { getSiteNameSettings, updateAllSiteNameLabels } from '../../domain/views/siteNameLabel'
import { removeRenamedViewNavigationItems, syncNavigationItems } from '../../domain/views/syncNavigation'
import { deleteView, renameView, validateViewName } from '../../domain/views/viewManagement'
import { createAutoViews } from '../../features/views/createAutoViews'
import { createBlankView } from '../../features/views/createBlankView'
import { createEmptyViewModel } from '../../features/views/createViewModel'
import { syncViewTitleText } from '../../features/views/syncViewTitleText'
import {
  loadDefaultIconLibrary,
  mergeIconLibraries,
} from '../../features/icons/defaultIconLibrary'
import { updateFloorGroupFrame } from '../../features/floors/updateFloorGroupFrame'
import { AutoViewDialog, type AutoViewApplyOptions } from '../../ui/view/AutoViewDialog'
import {
  ViewSettingsDialog,
  type FloorGroupFrameFormValues,
  type ViewPropertiesFormValues,
} from '../../ui/view/ViewSettingsDialog'
import { ViewNameDialog } from '../../ui/view/ViewNameDialog'

function getSelectedView(
  views: FuxaViewSummary[],
  selectedViewId: string,
): FuxaViewSummary | undefined {
  return views.find((view) => (view.id || view.key) === selectedViewId) ?? views[0]
}

export interface UseViewDialogsOptions {
  config: ParsedFuxaConfig | null
  models: Map<string, ExportViewModel>
  modifiedViewIds: ReadonlySet<string>
  tags: IndexedTag[]
  iconLibrary: IconLibraryEntry[]
  selectedView: FuxaViewSummary | undefined
  selectedViewId: string
  messageApi: MessageInstance
  commitDocumentEdit: (
    base: ParsedFuxaConfig,
    nextRaw: ParsedFuxaConfig['rawConfig'],
    nextModels?: Map<string, ExportViewModel>,
    nextModifiedViewIds?: Set<string>,
  ) => void
  setSelectedViewId: (viewId: string) => void
}

export function useViewDialogs({
  config,
  models,
  modifiedViewIds,
  tags,
  iconLibrary,
  selectedView,
  selectedViewId,
  messageApi,
  commitDocumentEdit,
  setSelectedViewId,
}: UseViewDialogsOptions) {
  const [viewDialogMode, setViewDialogMode] = useState<'create' | 'rename' | null>(null)
  const [viewDialogTargetId, setViewDialogTargetId] = useState('')
  const [autoViewDialogOpen, setAutoViewDialogOpen] = useState(false)
  const [defaultIconLibrary, setDefaultIconLibrary] = useState<IconLibraryEntry[] | null>(null)
  const [defaultIconLibraryLoading, setDefaultIconLibraryLoading] = useState(false)
  const [defaultIconLibraryError, setDefaultIconLibraryError] = useState<string>()
  const [viewSettingsOpen, setViewSettingsOpen] = useState(false)
  const [viewSettingsTab, setViewSettingsTab] = useState<'floor-frame' | 'view-properties'>('floor-frame')
  const [viewSettingsInitial, setViewSettingsInitial] = useState<{
    floorFrame?: FloorGroupFrameFormValues
    viewProperties?: ViewPropertiesFormValues
  }>({})
  const viewDialogInitialName = viewDialogMode === 'rename' ? selectedView?.name ?? '' : ''
  // 專案既有圖示優先；預設圖示庫只補上名稱與圖片 ID 不重複的項目。
  const autoViewIconLibrary = useMemo(
    () => mergeIconLibraries(iconLibrary, defaultIconLibrary ?? []),
    [iconLibrary, defaultIconLibrary],
  )
  const baDisconnectStations = useMemo(
    () => (config ? resolveBaDisconnectStationTags(config.rawConfig, tags) : []),
    [config, tags],
  )
  const baDisconnectIcon = useMemo(
    () => findBaDisconnectIcon(autoViewIconLibrary),
    [autoViewIconLibrary],
  )

  function reportError(action: string, error: unknown) {
    messageApi.error(`${action}：${getErrorMessage(error)}`)
  }

  function openViewDialog(mode: 'create' | 'rename') {
    if (!config) return
    const targetId = mode === 'rename' ? selectedView?.id ?? '' : ''
    if (mode === 'rename' && !targetId) return
    setViewDialogMode(mode)
    setViewDialogTargetId(targetId)
  }

  function validateViewNameInput(value: unknown) {
    if (!config) throw new Error('請先載入配置。')
    const validation = validateViewName(
      config.rawConfig.hmi.views,
      value,
      viewDialogMode === 'rename' ? viewDialogTargetId : undefined,
    )
    if (!validation.valid && validation.reason === 'duplicate') {
      throw new Error('此 View 名稱已存在，請使用不同名稱。')
    }
  }

  function handleViewNameSubmit(values: { name: string }) {
    if (!config || !viewDialogMode) return
    const validation = validateViewName(
      config.rawConfig.hmi.views,
      values.name,
      viewDialogMode === 'rename' ? viewDialogTargetId : undefined,
    )
    if (!validation.valid) {
      const message = validation.reason === 'empty'
        ? 'View 名稱不可空白。'
        : validation.reason === 'duplicate'
          ? `View「${values.name.trim()}」已存在，請使用不同名稱。`
          : '找不到要修改的 View。'
      messageApi.error(message)
      return
    }

    try {
      let nextRaw = structuredClone(config.rawConfig)
      const nextModels = new Map(models)
      let selectedId = selectedView ? selectedView.id || selectedView.key : ''
      if (viewDialogMode === 'create') {
        const { view } = createBlankView(
          nextRaw,
          validation.name,
          selectedView?.id ?? '',
          createBrowserSvgDeps(),
        )
        const viewId = view.id
        if (typeof viewId !== 'string') throw new Error('新增 View 缺少有效 ID。')
        nextRaw.hmi.views.push(view)
        nextModels.set(viewId, createEmptyViewModel(nextRaw, viewId))
        selectedId = viewId
      } else {
        const previousView = nextRaw.hmi.views.find((view) => isRecord(view) && view.id === viewDialogTargetId)
        const previousName = isRecord(previousView) && typeof previousView.name === 'string' ? previousView.name : ''
        const result = renameView(nextRaw.hmi.views, viewDialogTargetId, validation.name)
        if (!result.renamed) throw new Error('找不到要修改的 View。')
        if (!result.changed) {
          setViewDialogMode(null)
          return
        }
        const syncedView = syncViewTitleText(result.view, validation.name, createBrowserSvgDeps())
        if (syncedView !== result.view) {
          const viewIndex = nextRaw.hmi.views.findIndex((view) => view === result.view)
          if (viewIndex >= 0) nextRaw.hmi.views[viewIndex] = syncedView
        }
        nextRaw = removeRenamedViewNavigationItems(nextRaw, viewDialogTargetId, previousName)
        nextRaw = syncNavigationItems(nextRaw)
      }

      commitDocumentEdit(config, nextRaw, nextModels)
      setSelectedViewId(selectedId)
      setViewDialogMode(null)
      messageApi.success(viewDialogMode === 'create'
        ? `已新增空白 View「${validation.name}」。`
        : `已將 View 名稱修改為「${validation.name}」。`)
    } catch (error) {
      reportError('View 操作失敗', error)
    }
  }

  function handleDeleteSelectedView() {
    if (!config || !selectedView || config.views.length <= 1 || !selectedView.id) return

    const previewConfig = structuredClone(config.rawConfig)
    const previewResult = deleteView(previewConfig, selectedView.id)
    if (!previewResult.deleted) {
      messageApi.error(previewResult.reason === 'last-view'
        ? '至少必須保留一個 View。'
        : '找不到要刪除的 View。')
      return
    }
    const fallbackId = previewResult.fallbackView?.id
    if (typeof fallbackId !== 'string' || !fallbackId) {
      messageApi.error('找不到可切換的替代 View。')
      return
    }
    const layout = isRecord(config.rawConfig.hmi.layout)
      ? config.rawConfig.hmi.layout
      : undefined
    const startWasDeleted = layout?.start === selectedView.id
    const referenceCount = previewResult.referenceCount ?? 0
    const referenceMessage = referenceCount > 0
      ? `將自動移除 ${referenceCount - (startWasDeleted ? 1 : 0)} 個導覽引用，${startWasDeleted ? `並將起始頁改為「${previewResult.fallbackView?.name || fallbackId}」。` : ''}`
      : '此 View 沒有導覽引用。'

    Modal.confirm({
      title: `確定刪除「${selectedView.name || selectedView.id}」？`,
      content: `${referenceMessage} 無法還原的 JSON 輸出前仍可使用復原功能。`,
      okText: '刪除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk() {
        try {
          const nextRaw = structuredClone(config.rawConfig)
          const result = deleteView(nextRaw, selectedView.id)
          if (!result.deleted) {
            throw new Error(result.reason === 'last-view'
              ? '至少必須保留一個 View。'
              : '找不到要刪除的 View。')
          }
          const nextModels = new Map(models)
          nextModels.delete(selectedView.id)
          const nextModifiedIds = new Set(modifiedViewIds)
          nextModifiedIds.delete(selectedView.id)
          commitDocumentEdit(config, nextRaw, nextModels, nextModifiedIds)
          setSelectedViewId(fallbackId)
          messageApi.success('已刪除 View，並處理其起始頁／導覽引用。')
        } catch (error) {
          reportError('刪除 View 失敗', error)
        }
      },
    })
  }

  function openAutoViewDialog() {
    setAutoViewDialogOpen(true)
    if (defaultIconLibrary || defaultIconLibraryLoading) return
    // 只在開啟一鍵配置時載入預設圖示庫，避免其圖片資料進入 JS bundle。
    setDefaultIconLibraryLoading(true)
    setDefaultIconLibraryError(undefined)
    loadDefaultIconLibrary()
      .then((icons) => setDefaultIconLibrary(icons))
      .catch((error: unknown) => setDefaultIconLibraryError(getErrorMessage(error)))
      .finally(() => setDefaultIconLibraryLoading(false))
  }

  function handleApplyAutoViews(options: AutoViewApplyOptions) {
    if (!config) return

    try {
      const result = createAutoViews(config.rawConfig, {
        tags,
        includeAutoFilled: options.includeAutoFilled,
        coilSwitchEnabled: options.coilSwitchEnabled,
        iconLibrary: autoViewIconLibrary,
        iconOverrides: options.iconOverrides,
        baStations: baDisconnectStations,
        baIcon: baDisconnectIcon,
      }, createBrowserSvgDeps())
      const nextModifiedViewIds = new Set(result.viewIds)
      commitDocumentEdit(config, result.config, result.models, nextModifiedViewIds)
      setSelectedViewId(result.viewIds[0] ?? '')
      setAutoViewDialogOpen(false)
      const groupMessage = result.tagGroupUpdatedCount > 0
        ? `，並更新 ${result.tagGroupUpdatedCount} 個 Tag 群組`
        : ''

      if (result.addedTagCount === 0) {
        const baWarning = result.baTagCount > 0 && !result.baViewCreated
          ? `；BA 站點找不到「路由器」圖示，未建立 ${BA_DISCONNECT_VIEW_NAME}。`
          : ''
        messageApi.success(`沒有可加入的 Tag，已建立 ${result.viewIds.length} 個空白 View${groupMessage}${baWarning}`)
        return
      }
      const skippedMessage = result.skippedTagCount > 0
        ? `，並排除 ${result.skippedTagCount} 筆自動補位 Tag`
        : ''
      const systemMessage = result.systemTagCount > 0
        ? `，並略過 ${result.systemTagCount} 個系統 Tag`
        : ''
      const warningMessage = result.iconWarningCount > 0
        ? `；${result.iconWarningCount} 個裝置有配對警告，已退回開關／矩形`
        : ''
      const baMessage = result.baViewCreated
        ? `，並建立 ${BA_DISCONNECT_VIEW_NAME}（${result.baTagCount} 站點）`
        : result.baTagCount > 0
          ? `；BA 站點找不到「路由器」圖示，未建立 ${BA_DISCONNECT_VIEW_NAME}`
          : ''
      messageApi.success(
        `已清除舊 View，建立 ${result.viewIds.length} 個 View，加入 ${result.addedTagCount} 個 Tag 元件（多狀態 ${result.multiStateComponentCount}、正常／告警 ${result.pairComponentCount}、一般圖示 ${result.singleIconComponentCount}）${groupMessage}${skippedMessage}${systemMessage}${warningMessage}${baMessage}。`,
      )
    } catch (error) {
      messageApi.error(`一鍵配置失敗：${getErrorMessage(error)}`)
    }
  }

  function openFloorFrameDialog() {
    if (!config) return
    const settings = getFloorGroupFrameSettings(config.rawConfig)
    const floorFrame = {
      ...settings,
      fillOpacityPercent: Math.round(settings.fillOpacity * 100),
    }
    const selected = getSelectedView(config.views, selectedViewId)
    const index = selected ? config.views.indexOf(selected) : 0
    let viewProperties = viewSettingsInitial.viewProperties
    try {
      const titleStyle = getViewTitleLabelSettings(
        config.rawConfig,
        selected?.id,
        DOMParser,
      )
      const siteSettings = getSiteNameSettings(config.rawConfig)
      const rawView = config.rawConfig.hmi.views.find(
        (view) => isRecord(view) && view.id === selected?.id,
      )
      const size = getViewSize(isRecord(rawView) ? rawView.profile : undefined)
      viewProperties = {
        viewWidth: size.width,
        viewHeight: size.height,
        bkcolor: getViewBackgroundInputColor(config.rawConfig, Math.max(index, 0)),
        viewTitleColor: titleStyle.color,
        viewTitleFontSize: titleStyle.fontSize,
        siteName: siteSettings.name,
        siteColor: siteSettings.color,
        siteFontSize: siteSettings.fontSize,
        siteBold: siteSettings.bold,
        siteItalic: siteSettings.italic,
        siteUnderline: siteSettings.underline,
      }
    } catch (error) {
      messageApi.error(`讀取 View 屬性失敗：${getErrorMessage(error)}`)
    }
    setViewSettingsInitial({ floorFrame, viewProperties })
    setViewSettingsTab('floor-frame')
    setViewSettingsOpen(true)
  }

  function handleFloorFrameSubmit(values: FloorGroupFrameFormValues) {
    if (!config) return
    try {
      const result = updateFloorGroupFrame(config.rawConfig, {
        ...values,
        fillOpacity: values.fillOpacityPercent / 100,
      })
      if (!result.changed) {
        setViewSettingsOpen(false)
        messageApi.info('群組底框設定沒有變更。')
        return
      }
      const updatedFrame = getFloorGroupFrameSettings(result.config)
      const nextModels = new Map(
        [...models].map(([viewId, model]) => [
          viewId,
          { ...model, floorGroupFrame: updatedFrame },
        ]),
      )
      const allViewIds = new Set([...models.keys(), ...modifiedViewIds])
      commitDocumentEdit(config, result.config, nextModels, allViewIds)
      setViewSettingsOpen(false)
      messageApi.success('已更新所有 View 的群組底框設定。')
    } catch (error) {
      messageApi.error(`更新群組底框設定失敗：${getErrorMessage(error)}`)
    }
  }

  function handleViewPropertiesSubmit(values: ViewPropertiesFormValues) {
    if (!config) return
    try {
      const backgroundResult = updateAllViewBackgrounds(config.rawConfig, values.bkcolor)
      const svgDeps = createBrowserSvgDeps()
      const sizeResult = updateAllViewSizes(
        backgroundResult.config,
        { width: values.viewWidth, height: values.viewHeight },
        svgDeps.Parser,
        svgDeps.serialize,
      )
      const titleResult = updateAllViewTitleLabels(
        sizeResult.config,
        { color: values.viewTitleColor, fontSize: values.viewTitleFontSize },
        svgDeps.Parser,
        svgDeps.serialize,
      )
      const siteResult = updateAllSiteNameLabels(
        titleResult.config,
        {
          name: values.siteName ?? '',
          color: values.siteColor,
          fontSize: values.siteFontSize,
          bold: values.siteBold,
          italic: values.siteItalic,
          underline: values.siteUnderline,
        },
        svgDeps,
      )
      if (!backgroundResult.changed
          && !sizeResult.changed
          && !titleResult.changed
          && !siteResult.changed) {
        setViewSettingsOpen(false)
        messageApi.info('View 屬性沒有變更。')
        return
      }
      const sizeChangedViewIds = sizeResult.changed
        ? new Set([...models.keys(), ...modifiedViewIds])
        : undefined
      commitDocumentEdit(
        config,
        siteResult.config,
        sizeChangedViewIds ? models : undefined,
        sizeChangedViewIds,
      )
      setViewSettingsOpen(false)
      messageApi.success('已更新所有 View 的尺寸、背景色與名稱標籤樣式。')
    } catch (error) {
      messageApi.error(`更新 View 屬性失敗：${getErrorMessage(error)}`)
    }
  }

  const viewDialogs = (
    <>
      <ViewNameDialog
        mode={viewDialogMode}
        initialName={viewDialogInitialName}
        validateName={validateViewNameInput}
        onSubmit={handleViewNameSubmit}
        onCancel={() => setViewDialogMode(null)}
      />
      {autoViewDialogOpen && (
        <AutoViewDialog
          open
          tags={tags}
          iconLibrary={autoViewIconLibrary}
          iconLibraryLoading={defaultIconLibraryLoading}
          iconLibraryError={defaultIconLibraryError}
          baStations={baDisconnectStations}
          baIcon={baDisconnectIcon}
          onApply={handleApplyAutoViews}
          onCancel={() => setAutoViewDialogOpen(false)}
        />
      )}
      <ViewSettingsDialog
        key={viewSettingsOpen ? 'open' : 'closed'}
        open={viewSettingsOpen}
        tab={viewSettingsTab}
        onTabChange={setViewSettingsTab}
        floorFrameInitialValues={viewSettingsInitial.floorFrame}
        viewPropertiesInitialValues={viewSettingsInitial.viewProperties}
        onFloorFrameSubmit={handleFloorFrameSubmit}
        onViewPropertiesSubmit={handleViewPropertiesSubmit}
        onCancel={() => setViewSettingsOpen(false)}
      />
    </>
  )

  return {
    viewDialogs,
    openViewDialog,
    handleDeleteSelectedView,
    openAutoViewDialog,
    openFloorFrameDialog,
  }
}
