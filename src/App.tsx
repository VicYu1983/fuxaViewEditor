import {
  useMemo,
  useRef,
  useState,
} from 'react'
import {
  Alert,
  Button,
  ConfigProvider,
  Empty,
  Layout,
  Modal,
  Space,
  Tag,
  Typography,
  message,
} from 'antd'
import zhTW from 'antd/locale/zh_TW'
import { normalizeProjectName, projectFileName } from './domain/config/serialization'
import { getErrorMessage } from './domain/shared/getErrorMessage'
import { isRecord } from './domain/shared/isRecord'
import { parseUpdatedConfig } from './app/lib/parseUpdatedConfig'
import { parseFuxaConfig } from './domain/config/parseFuxaConfig'
import { seedDefaultCustomStylesIfEmpty } from './domain/config/defaultCustomStyles'
import { measureSvgBounds } from './app/lib/measureSvgBounds'
import { createBrowserSvgDeps } from './app/lib/browserSvgDeps'
import {
  buildDuplicateTagGroups,
} from './domain/tags/tagViews'
import { DevicesTab, type DevicesTabHandle } from './ui/device/DevicesTab'
import { BaDisconnectTab } from './ui/device/BaDisconnectTab'
import { EditorHeader } from './ui/layout/EditorHeader'
import { floorPlanKeyForView } from './domain/floorPlans/floorPlanLibrary'
import { ProjectManagerDialog } from './ui/device/ProjectManagerDialog'
import {
  TagCreateTab,
  type TagCreateStatus,
  type TagCreateTabHandle,
} from './ui/device/TagCreateTab'
import {
  TagAlarmsTab,
  type TagAlarmStatus,
  type TagAlarmsTabHandle,
} from './ui/device/TagAlarmsTab'
import {
  TagAddTab,
  type TagAddStatus,
  type TagAddTabHandle,
} from './ui/device/TagAddTab'
import { PreviewPanel } from './ui/preview/PreviewPanel'
import { FloorPlanLayoutPanel } from './ui/view/FloorPlanLayoutPanel'
import { FloorsTab } from './ui/device/FloorsTab'
import { ViewSidebar } from './ui/view/ViewSidebar'
import { FloorPlanViewCard } from './ui/view/FloorPlanViewCard'
import { GridSettingsCard } from './ui/view/GridSettingsCard'
import { ManagedComponentCard } from './ui/view/ManagedComponentCard'
import {
  findViewIdsNeedingReapply,
  needsVoiceBridgeUpdate,
  prepareFuxaConfigExport,
} from './domain/config/prepareFuxaConfigExport'
import { createFuxaConfigExportDependencies } from './domain/config/fuxaConfigExportDependencies'
import { buildViewEditorModels } from './domain/views/buildViewEditorModels'
import { viewsNeedTransparentBackground } from './domain/views/viewBackground'
import { navigationNeedsSync } from './domain/views/syncNavigation'
import { buildingFloorButtonsNeedSync } from './domain/buildingFloors/buildingFloorButtons'
import {
  TOOL_SETTINGS_OUTDATED_MESSAGE,
  isToolSettingsOutdated,
} from './domain/config/toolSettings'
import { groupBuildingFloors, parseBuildingFloorName } from './domain/buildingFloors/buildingFloors'
import {
  buildTagIndex,
  isAutoFilledTag,
} from './domain/tags/index'
import {
  deviceTagsNeedAddressSorting,
} from './domain/devices/deviceTagAddressSort'
import { getIconLibrary } from './domain/icons/iconLibrary'
import {
  loadDefaultIconLibrary,
  seedDefaultIconLibraryIfEmpty,
} from './features/icons/defaultIconLibrary'
import { groupComponentsByFloor } from './domain/layout/floorLayout'
import { getFloorGroupFrameSettings } from './domain/layout/floorGroupFrame'
import { hasCurrentFloorFrameLayout } from './domain/layout/floorGroupFrame'
import { usePreview } from './app/hooks/usePreview'
import { useFuxaHost } from './app/hooks/useFuxaHost'
import { useProjectManager } from './app/hooks/useProjectManager'
import { useComponentManagement } from './app/hooks/useComponentManagement'
import { useViewDialogs } from './app/hooks/useViewDialogs'
import { useIconLibraryManager } from './app/hooks/useIconLibraryManager'
import { useFloorPlanLibrary } from './app/hooks/useFloorPlanLibrary'
import {
  applyTagFloorAssignments,
  applyTagFloors,
  type TagFloorAssignment,
} from './features/floors/applyTagFloors'
import type { FuxaViewSummary, ParsedFuxaConfig } from './domain/config/types'
import type { GeneratedComponent } from './domain/svg/validateGeneratedView'
import type { ExportViewModel } from './domain/config/prepareFuxaConfigExport'
import { EditorProvider } from './app/store/EditorProvider'
import { useConfigEdit } from './app/hooks/useConfigEdit'
import './styles/index.css'

const { Content } = Layout
const { Text, Title } = Typography

function getSelectedView(
  views: FuxaViewSummary[],
  selectedViewId: string,
): FuxaViewSummary | undefined {
  return views.find((view) => (view.id || view.key) === selectedViewId) ?? views[0]
}

function resolveProjectName(rawName: unknown, fallback: string): string {
  return typeof rawName === 'string' && rawName.trim()
    ? normalizeProjectName(rawName)
    : fallback
}

function EditorWorkspace() {
  const {
    editor,
    commitDocumentEdit,
    replaceDocument,
    editView,
    resetEditor,
    undo,
    redo,
  } = useConfigEdit()
  const [messageApi, contextHolder] = message.useMessage()
  const [projectName, setProjectName] = useState('新專案')
  const [selectedViewId, setSelectedViewId] = useState('')
  const tagCreateRef = useRef<TagCreateTabHandle>(null)
  const [tagCreateStatus, setTagCreateStatus] = useState<TagCreateStatus>({ specCount: 0, canCreate: false })
  const tagAlarmRef = useRef<TagAlarmsTabHandle>(null)
  const [tagAlarmStatus, setTagAlarmStatus] = useState<TagAlarmStatus>({ selectedCount: 0, canSubmit: false })
  const tagAddRef = useRef<TagAddTabHandle>(null)
  const deviceTabRef = useRef<DevicesTabHandle>(null)
  const [tagAddStatus, setTagAddStatus] = useState<TagAddStatus>({ selectedCount: 0 })
  const fuxaSync = useFuxaHost({
    messageApi,
    loadProject: async (parsed) => {
      await replaceWorkspace(parsed)
      setProjectName(resolveProjectName(parsed.rawConfig.name, '新專案'))
    },
    buildSyncProject: () => {
      const prepared = prepareCurrentExport()
      return prepared ? JSON.parse(prepared.text) as unknown : null
    },
  })
  const [modelErrors, setModelErrors] = useState<Map<string, string>>(new Map())
  const [unsupported, setUnsupported] = useState<Map<string, string[]>>(new Map())
  const [modelWarnings, setModelWarnings] = useState<Map<string, string[]>>(new Map())
  const { models, modifiedViewIds } = editor
  const config = editor.document
  const normalizedProjectName = normalizeProjectName(projectName)
  const projectNameNeedsExport = Boolean(config)
    && config?.rawConfig.name !== normalizedProjectName
  const isDirty = editor.configurationDirty || modifiedViewIds.size > 0 || projectNameNeedsExport

  const workspaceLoadSequence = useRef(0)

  async function replaceWorkspace(parsed: ParsedFuxaConfig) {
    const sequence = ++workspaceLoadSequence.current
    let workspace = parsed
    let seeded = false
    if (getIconLibrary(workspace.rawConfig).length === 0) {
      // 新案場沒有圖示庫時，以 default-icon-library.json 補齊；補齊後標記為已修改，才匯出得出去。
      try {
        const icons = await loadDefaultIconLibrary()
        if (sequence !== workspaceLoadSequence.current) return
        const seedResult = seedDefaultIconLibraryIfEmpty(workspace.rawConfig, icons)
        seeded = seedResult.changed
        if (seeded) {
          workspace = {
            ...workspace,
            rawConfig: seedResult.config,
            devices: seedResult.config.devices,
          }
          messageApi.success(`圖示庫為空，已載入預設圖示 ${icons.length} 個。`)
        }
      } catch (error) {
        if (sequence !== workspaceLoadSequence.current) return
        messageApi.warning(`預設圖示庫載入失敗：${getErrorMessage(error)}`)
      }
    }
    if (sequence !== workspaceLoadSequence.current) return
    const customStylesSeeded = seedDefaultCustomStylesIfEmpty(workspace.rawConfig)
    const editorModels = buildViewEditorModels(workspace.rawConfig, DOMParser, measureSvgBounds)
    resetEditor(editorModels.models, workspace, seeded || customStylesSeeded)
    setModelErrors(editorModels.errors)
    setUnsupported(editorModels.unsupported)
    setModelWarnings(editorModels.warnings)
    resetTagAddSession()
    const firstView = workspace.views[0]
    setSelectedViewId(firstView ? firstView.id || firstView.key : '')
  }

  const selectedView = useMemo(
    () => config ? getSelectedView(config.views, selectedViewId) : undefined,
    [config, selectedViewId],
  )
  const viewNameById = useMemo(() => new Map(
    (config?.views ?? []).map((view) => [view.id || view.key, view.name] as const),
  ), [config])

  function reportError(action: string, error: unknown) {
    messageApi.error(`${action}：${getErrorMessage(error)}`)
  }
  const selectedModel = selectedView ? models.get(selectedView.id) : undefined
  const tags = useMemo(
    () => config ? [...buildTagIndex(config.rawConfig).values()] : [],
    [config],
  )
  const duplicateTagGroups = useMemo(() => buildDuplicateTagGroups(tags), [tags])
  const duplicateTagIds = useMemo(() => new Set(
    duplicateTagGroups.flatMap((group) => group.map((tag) => tag.id)),
  ), [duplicateTagGroups])
  const managedComponentGroups = useMemo(() => {
    if (!selectedModel) return []
    const components = selectedModel.components.filter(
      (component): component is GeneratedComponent => component.managed !== false,
    )
    const componentsByKey = new Map(components.map((component) => [component.key, component]))
    return groupComponentsByFloor(
      components,
      new Map(tags.map((tag) => [tag.id, tag] as const)),
    ).map((group) => ({
      ...group,
      items: group.items.flatMap((component) => {
        const managed = componentsByKey.get(component.key)
        return managed ? [managed] : []
      }),
    }))
  }, [selectedModel, tags])
  const iconLibrary = useMemo(
    () => config ? getIconLibrary(config.rawConfig) : [],
    [config],
  )
  const {
    deviceManagerOpen,
    setDeviceManagerOpen,
    projectManagerTab,
    setProjectManagerTab,
    floorSession,
    tagAddSession,
    resetTagAddSession,
    deviceManagerMode,
    managedDeviceId,
    deviceTagSession,
    deviceAddressShiftStep,
    setDeviceAddressShiftStep,
    modbusDevices,
    managedDevice,
    deviceInitialValues,
    managedDeviceTags,
    autoFilledManagedDeviceTags,
    deviceTagMoveTargets,
    addressFillPlan,
    addressFillError,
    tagCreateDefaultDeviceId,
    openDeviceManager,
    selectManagedDevice,
    openDeviceTagEditor,
    handleUpdateDeviceTag,
    handleMoveDeviceTags,
    handleDeleteDeviceTag,
    handleDeleteAutoFilledDeviceTags,
    startCreateModbusDevice,
    handleModbusDeviceSave,
    handleShiftDeviceAddresses,
    handleFillDeviceAddresses,
    handleDeleteManagedDevice,
    openBatchAddTab,
    openTagCreateTab,
    handleCreateTags,
    handleCreateBaDisconnectTags,
    handleBatchAdd,
  } = useProjectManager({
    config,
    models,
    tags,
    iconLibrary,
    selectedView,
    selectedModel,
    viewNameById,
    messageApi,
    commitDocumentEdit,
    editView,
  })
  const buildingFloorGroups = useMemo(
    () => groupBuildingFloors(config?.views ?? []),
    [config],
  )
  const batchableTags = useMemo(() => tags.filter((tag) => !isAutoFilledTag(tag)), [tags])
  const canBatchCreateTags = Boolean(config)
    && !Object.keys(config?.rawConfig.devices ?? {}).every((id) => id === '0')
  const usedTagIds = new Set(selectedModel?.components.map((component) => component.tagId) ?? [])
  const {
    preview,
    realtime: previewRealtime,
    setRealtime: setPreviewRealtime,
    stale: previewStale,
    refresh: handleRefreshPreview,
  } = usePreview({ config, models, selectedView })
  const {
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
  } = useComponentManagement({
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
  })
  const {
    viewDialogs,
    openViewDialog,
    handleDeleteSelectedView,
    openAutoViewDialog,
    openFloorFrameDialog,
  } = useViewDialogs({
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
  })
  const { iconLibraryDialogs, openIconLibrary } = useIconLibraryManager({
    config,
    models,
    modifiedViewIds,
    tags,
    iconLibrary,
    viewNameById,
    messageApi,
    commitDocumentEdit,
  })
  const { floorPlanLibrary, floorPlanLibraryDialog, openFloorPlanLibrary } = useFloorPlanLibrary({
    config,
    models,
    modifiedViewIds,
    buildingFloorGroups,
    messageApi,
    commitDocumentEdit,
  })

  function prepareCurrentExport() {
    if (!config) return null
    const hasFloorFrames = [...models.values()].some((model) =>
      model.components.length > 0 || Object.keys(model.floorFrames).length > 0)
    const floorFrameLayoutNeedsUpdate = !hasCurrentFloorFrameLayout(config.rawConfig)
      && hasFloorFrames
    const exportDirty = isDirty
      || findViewIdsNeedingReapply([...models.values()]).size > 0
      || floorFrameLayoutNeedsUpdate
      || deviceTagsNeedAddressSorting(config.rawConfig)
      || needsVoiceBridgeUpdate(config.rawConfig)
      || navigationNeedsSync(config.rawConfig)
      || buildingFloorButtonsNeedSync(config.rawConfig, DOMParser)
      || viewsNeedTransparentBackground(config.rawConfig)
    const dependencies = exportDirty
      ? createFuxaConfigExportDependencies(config.rawConfig, createBrowserSvgDeps())
      : undefined
    return prepareFuxaConfigExport({
        config: config.rawConfig,
        originalText: config.originalText,
        sourceFormat: config.sourceFormat,
        dirty: exportDirty,
        projectName: normalizedProjectName,
        models: [...models.values()],
        modifiedViewIds,
        tags: buildTagIndex(config.rawConfig),
      }, dependencies)
  }

  function handleExportConfig() {
    if (!config) return

    try {
      const prepared = prepareCurrentExport()
      if (!prepared) return
      const blob = new Blob([prepared.text], { type: 'application/json;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = projectFileName(normalizedProjectName)
      link.hidden = true
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 0)
      let modelsToReset = models
      if (prepared.dirty) {
        const savedModels = new Map<string, ExportViewModel>()
        for (const model of prepared.models) {
          savedModels.set(model.viewId, {
            ...model,
            originalComponents: structuredClone(model.components),
            originalFloorTitleIds: structuredClone(model.floorTitleIds),
            originalFloorFrameIds: structuredClone(model.floorFrameIds),
          })
        }
        modelsToReset = savedModels
      }
      const savedConfig = prepared.dirty
        ? parseUpdatedConfig(prepared.config, config)
        : config
      resetEditor(modelsToReset, savedConfig)
      messageApi.success(prepared.dirty ? '已匯出修改後的配置 JSON。' : '已另存配置 JSON。')
    } catch (error) {
      messageApi.error(`匯出失敗：${getErrorMessage(error)}`)
    }
  }

  async function loadConfigFile(file: File) {
    try {
      const parsed = parseFuxaConfig(await file.text())
      await replaceWorkspace(parsed)
      setProjectName(resolveProjectName(
        parsed.rawConfig.name,
        normalizeProjectName(file.name) || '新專案',
      ))
      messageApi.success(`已讀取 ${file.name}。`)
    } catch (error) {
      messageApi.error(`讀取 JSON 失敗：${getErrorMessage(error)}`)
    }
  }

  function handleLoadConfigFile(file: File) {
    if (!isDirty) {
      void loadConfigFile(file)
      return
    }
    Modal.confirm({
      title: '讀取 JSON 會捨棄未匯出的修改',
      content: '目前有未匯出的修改，讀取 JSON 會捨棄這些修改。確定要繼續嗎？',
      okText: '讀取',
      cancelText: '取消',
      onOk: () => loadConfigFile(file),
    })
  }

  function applyFloorChange(tagIds: readonly string[], value: string) {
    if (!config || !tagIds.length) return
    try {
      const result = applyTagFloors(config.rawConfig, tagIds, value)
      if (!result.changedCount) {
        messageApi.info('選取的 Tag 群組沒有變更。')
        return
      }
      commitDocumentEdit(config, result.config)
      messageApi.success(`已更新 ${result.changedCount} 個 Tag 的群組。`)
    } catch (error) {
      reportError('更新 Tag 群組失敗', error)
    }
  }

  function applyFloorGroups(assignments: readonly TagFloorAssignment[]) {
    if (!config || !assignments.length) return
    try {
      const result = applyTagFloorAssignments(config.rawConfig, assignments)
      if (!result.changedCount) {
        messageApi.info('所有 Tag 的群組都沒有變更。')
        return
      }
      commitDocumentEdit(config, result.config)
      messageApi.success(`已自動更新 ${result.changedCount} 個 Tag 的群組。`)
    } catch (error) {
      reportError('自動產生 Tag 群組失敗', error)
    }
  }

  const previewPanel = (
    <PreviewPanel
      preview={preview}
      realtime={previewRealtime}
      onRealtimeChange={setPreviewRealtime}
      onRefresh={handleRefreshPreview}
      hasSelection={Boolean(config && selectedView)}
      viewName={selectedView?.name}
      stale={previewStale}
    />
  )

  const selectedRawView = config?.rawConfig.hmi.views.find(
    (view) => isRecord(view) && view.id === selectedView?.id,
  )
  const selectedFloorKey = selectedView ? floorPlanKeyForView(selectedView.name) : null
  const selectedFloorPlan = selectedFloorKey ? floorPlanLibrary[selectedFloorKey] ?? null : null
  const floorPlanLayoutPanel = config && selectedView && selectedModel?.floorPlan === true ? (
    <FloorPlanLayoutPanel
      model={selectedModel}
      profile={isRecord(selectedRawView) ? selectedRawView.profile : undefined}
      tags={buildTagIndex(config.rawConfig)}
      floorGroupFrame={getFloorGroupFrameSettings(config.rawConfig)}
      floorPlanImage={selectedFloorPlan}
      onMoveTag={(tagId, dx, dy) => handleMoveFloorTag(selectedView.id, tagId, dx, dy)}
    />
  ) : null

  return (
    <ConfigProvider
      locale={zhTW}
      theme={{
        token: {
          colorPrimary: '#2563eb',
          colorInfo: '#2563eb',
          colorLink: '#2563eb',
          colorError: '#dc2626',
          colorSuccess: '#16a34a',
          colorWarning: '#d97706',
          colorTextBase: '#1e293b',
          colorBgLayout: '#f4f6fa',
          borderRadius: 8,
          controlHeight: 32,
          fontFamily: '"Segoe UI", "Microsoft JhengHei", sans-serif',
        },
      }}
    >
      {contextHolder}
      {componentMoveDialogs}
      {viewDialogs}
      {iconLibraryDialogs}
      {floorPlanLibraryDialog}
      <ProjectManagerDialog
        open={deviceManagerOpen}
        tab={projectManagerTab}
        onTabChange={setProjectManagerTab}
        okText={deviceManagerMode === 'create' ? '建立設備' : '儲存設備'}
        footer={projectManagerTab === 'devices'
          ? undefined
          : projectManagerTab === 'alarms'
            ? [
              <Button key="cancel" onClick={() => setDeviceManagerOpen(false)}>
                關閉
              </Button>,
              <Button
                key="apply-alarms"
                type="primary"
                disabled={!tagAlarmStatus.canSubmit}
                onClick={() => tagAlarmRef.current?.submit()}
              >
                設定 {tagAlarmStatus.selectedCount} 個告警
              </Button>,
            ]
            : projectManagerTab === 'tag-create'
              ? [
                <Button key="cancel" onClick={() => setDeviceManagerOpen(false)}>
                  關閉
                </Button>,
                <Button
                  key="create-tags"
                  type="primary"
                  disabled={!tagCreateStatus.canCreate}
                  onClick={() => tagCreateRef.current?.submit()}
                >
                  建立 {tagCreateStatus.specCount} 個 Tag
                </Button>,
              ]
              : projectManagerTab === 'tag-add'
                ? [
                  <Button key="cancel" onClick={() => setDeviceManagerOpen(false)}>
                    關閉
                  </Button>,
                  <Button
                    key="add-tags"
                    type="primary"
                    disabled={tagAddStatus.selectedCount === 0}
                    onClick={() => tagAddRef.current?.submit()}
                  >
                    加入 {tagAddStatus.selectedCount} 筆
                  </Button>,
                ]
            : [
              <Button key="close" onClick={() => setDeviceManagerOpen(false)}>
                關閉
              </Button>,
            ]}
        onCancel={() => setDeviceManagerOpen(false)}
        onOk={projectManagerTab === 'devices'
          ? () => deviceTabRef.current?.submit()
          : projectManagerTab === 'tag-create'
            ? () => tagCreateRef.current?.submit()
            : projectManagerTab === 'tag-add'
              ? () => tagAddRef.current?.submit()
            : undefined}
        width={projectManagerTab === 'alarms'
          ? 1200
          : projectManagerTab === 'tag-create' ? 1000 : 900}
        items={[
            {
              key: 'devices',
              label: '設備與 Tag',
              children: <DevicesTab
                key={`${deviceManagerMode}:${managedDeviceId}:${deviceTagSession}`}
                ref={deviceTabRef}
                mode={deviceManagerMode}
                managedDeviceId={managedDeviceId}
                devices={modbusDevices}
                managedDevice={managedDevice}
                managedDeviceTags={managedDeviceTags}
                autoFilledTagCount={autoFilledManagedDeviceTags.length}
                duplicateTagGroups={duplicateTagGroups}
                duplicateTagIds={duplicateTagIds}
                moveTargets={deviceTagMoveTargets}
                existingTags={tags}
                canBatchAddTags={Boolean(selectedModel) && batchableTags.length > 0}
                canBatchCreateTags={canBatchCreateTags}
                addressFillPlan={addressFillPlan ?? null}
                addressFillError={addressFillError ?? null}
                addressShiftStep={deviceAddressShiftStep}
                deviceInitialValues={deviceInitialValues}
                deviceTagSession={deviceTagSession}
                onSelectDevice={selectManagedDevice}
                onCreateDevice={startCreateModbusDevice}
                onOpenBatchAddTags={openBatchAddTab}
                onOpenTagCreate={openTagCreateTab}
                onAddressShiftStepChange={setDeviceAddressShiftStep}
                onShiftAddresses={handleShiftDeviceAddresses}
                onFillAddresses={handleFillDeviceAddresses}
                onDeleteAutoFilledTags={handleDeleteAutoFilledDeviceTags}
                onDeleteDevice={handleDeleteManagedDevice}
                onSaveDevice={handleModbusDeviceSave}
                onPrepareTagEdit={openDeviceTagEditor}
                onUpdateTag={handleUpdateDeviceTag}
                onMoveTags={handleMoveDeviceTags}
                onDeleteTag={handleDeleteDeviceTag}
              />,
            },
            {
              key: 'alarms',
              label: '告警設定',
              children: <TagAlarmsTab
                ref={tagAlarmRef}
                config={config}
                tags={tags}
                models={models}
                onDocumentEdit={(document) => replaceDocument(document, models)}
                onNotify={(type, content) => messageApi[type](content)}
                onStatusChange={setTagAlarmStatus}
              />,
            },
            {
              key: 'tag-create',
              label: '批次建立 Tag',
              children: <TagCreateTab
                ref={tagCreateRef}
                config={config}
                initialDeviceId={tagCreateDefaultDeviceId}
                canAddToView={Boolean(selectedView && selectedModel)}
                onCreate={handleCreateTags}
                onWarning={(warning) => messageApi.warning(warning)}
                onStatusChange={setTagCreateStatus}
              />,
            },
            {
              key: 'tag-add',
              label: '批次加入 Tag',
              children: <TagAddTab
                key={tagAddSession}
                ref={tagAddRef}
                tags={batchableTags}
                models={models}
                currentViewTagIds={usedTagIds}
                iconLibrary={iconLibrary}
                onSubmit={handleBatchAdd}
                onStatusChange={setTagAddStatus}
              />,
            },
            {
              key: 'floors',
              label: '群組管理',
              children: <FloorsTab
                key={floorSession}
                tags={tags}
                onApplyFloor={applyFloorChange}
                onApplyFloorGroups={applyFloorGroups}
                onNotify={(type, content) => messageApi[type](content)}
              />,
            },
            {
              key: 'ba-disconnect',
              label: '創立特BA模組斷綫設定',
              children: <BaDisconnectTab config={config} onCreate={handleCreateBaDisconnectTags} />,
            },
          ]}
        />
      <Layout className="editor-shell">
        <EditorHeader
          projectName={projectName}
          onProjectNameChange={setProjectName}
          canUndo={editor.past.length > 0}
          canRedo={editor.future.length > 0}
          onUndo={() => undo()}
          onRedo={() => redo()}
          fuxaSyncStatus={fuxaSync.status}
          hasConfig={Boolean(config)}
          isDirty={isDirty}
          onLoadConfigFile={handleLoadConfigFile}
          onExportConfig={handleExportConfig}
          onSyncToFuxa={fuxaSync.sync}
          onOpenProjectManager={openDeviceManager}
          onOpenAutoView={openAutoViewDialog}
          onOpenIconLibrary={openIconLibrary}
          onOpenFloorPlanLibrary={openFloorPlanLibrary}
          onOpenViewSettings={openFloorFrameDialog}
        />

        <Layout className="editor-body">
          <ViewSidebar
            views={config?.views ?? null}
            selectedView={selectedView}
            onSelectView={setSelectedViewId}
            onCreateView={() => openViewDialog('create')}
            onRenameView={() => openViewDialog('rename')}
            onDeleteView={handleDeleteSelectedView}
          />

          <Content className="workspace">
            {!config ? (
              <div className="welcome-panel">
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description={(
                    <Space orientation="vertical" size={4}>
                      <Title level={4}>開始編輯 FUXA View</Title>
                      <Text type="secondary">
                        請從 FUXA 編輯器開啟本工具，以載入目前專案並進行同步。
                      </Text>
                    </Space>
                  )}
                />
              </div>
            ) : (
              <div className="workspace-content">
                <div className="workspace-title">
                  <div>
                    <Text className="eyebrow">CONFIGURATION</Text>
                    <Title level={3}>{selectedView?.name ?? 'View'}</Title>
                  </div>
                  <Space size="small">
                    {selectedView && parseBuildingFloorName(selectedView.name) && (
                      <Tag color="blue">樓層功能已開啟</Tag>
                    )}
                    <Tag color={isDirty ? 'orange' : 'blue'}>
                      {isDirty ? '有未匯出修改' : 'View 元件管理'}
                    </Tag>
                  </Space>
                </div>

                {isToolSettingsOutdated(config.rawConfig) && (
                  <Alert
                    type="warning"
                    showIcon
                    title="工具版本可能過舊"
                    description={TOOL_SETTINGS_OUTDATED_MESSAGE}
                  />
                )}

                {selectedView ? (
                  <Space className="view-panels" orientation="vertical" size="middle">
                    {modelErrors.has(selectedView.id) ? (
                      <div className="editor-columns">
                        <Alert
                          type="warning"
                          showIcon
                          title="此 View 無法編輯"
                          description={modelErrors.get(selectedView.id)}
                        />
                        {previewPanel}
                      </div>
                    ) : (
                      <>
                        <div className="editor-columns">
                          <div className="editor-controls">
                        {selectedModel && (
                          <GridSettingsCard
                            viewId={selectedView.id}
                            grid={selectedModel.grid}
                            onUpdateGrid={handleUpdateGrid}
                          />
                        )}
                        {selectedModel && (
                          <FloorPlanViewCard
                            floorPlan={selectedModel.floorPlan === true}
                            onChange={(floorPlan) => handleUpdateFloorPlan(selectedView.id, floorPlan)}
                          />
                        )}
                      <ManagedComponentCard
                        viewId={selectedView.id}
                        managedCount={selectedModel?.components.filter(
                          (component) => component.managed !== false,
                        ).length ?? 0}
                        groups={managedComponentGroups}
                        tags={tags}
                        iconLibrary={iconLibrary}
                        batchAddDisabled={!selectedModel || tags.length === 0}
                        batchMoveDisabled={
                          !selectedView
                          || !selectedModel?.components.some(
                            (component) => component.managed !== false,
                          )
                          || !config?.views.some((view) => {
                            const id = view.id || view.key
                            return id !== selectedView.id && models.has(id)
                          })
                        }
                        onOpenBatchAdd={openBatchAddTab}
                        onOpenBatchMove={openBatchMoveDialog}
                        onUpdateComponent={handleUpdateComponent}
                        onUpdateGraphic={handleUpdateGraphic}
                        onUpdateMultiStateBinding={handleUpdateMultiStateBinding}
                        onMoveComponent={handleMoveComponent}
                        onOpenComponentMove={openComponentMoveDialog}
                        onRemoveComponent={handleRemoveComponent}
                      />
                    {(modelWarnings.get(selectedView.id)?.length ?? 0) > 0 && (
                      <Alert
                        type="warning"
                        showIcon
                        title="部分 Tag 元件已被移除"
                        description={modelWarnings.get(selectedView.id)?.join('；')}
                      />
                    )}
                    {(unsupported.get(selectedView.id)?.length ?? 0) > 0 && (
                      <Alert
                        type="info"
                        showIcon
                        title="部分既有 SVG 元件不會自動移動"
                        description={unsupported.get(selectedView.id)?.join('；')}
                      />
                    )}
                        </div>
                        {previewPanel}
                        </div>
                        {floorPlanLayoutPanel}
                      </>
                    )}
                  </Space>
                ) : (
                  <Alert type="info" showIcon title="此配置沒有可選取的 View。" />
                )}
              </div>
            )}
          </Content>
        </Layout>
      </Layout>
    </ConfigProvider>
  )
}

export default function App() {
  return (
    <EditorProvider>
      <EditorWorkspace />
    </EditorProvider>
  )
}
