import { useMemo, useState } from 'react'
import { Modal } from 'antd'
import type { MessageInstance } from 'antd/es/message/interface'
import type { ExportViewModel } from '../../domain/config/prepareFuxaConfigExport'
import type { FuxaViewSummary, ParsedFuxaConfig } from '../../domain/config/types'
import type { IconLibraryEntry } from '../../domain/icons/iconLibrary'
import {
  AUTO_FILLED_TAG_DESCRIPTION,
  buildTagIndex,
  isBooleanTag,
  isCoilTag,
  type IndexedTag,
} from '../../domain/tags/index'
import {
  EMPTY_DEVICE_FORM_VALUES,
  readDeviceFormValues,
  readManagedDeviceTags,
  readModbusDevices,
  type ModbusDeviceFormValues,
} from '../../domain/devices/readModbusDevices'
import { getNextAvailableAddress, type TagBatchSpec } from '../../domain/tags/batch'
import { getErrorMessage } from '../../domain/shared/getErrorMessage'
import { isRecord } from '../../domain/shared/isRecord'
import { createBrowserSvgParserDeps } from '../lib/browserSvgDeps'
import { findTagReferences } from '../../features/devices/findTagReferences'
import {
  deleteManagedDevice,
  fillModbusDeviceAddressGaps,
  previewModbusAddressFill,
  saveModbusDevice,
  shiftModbusDeviceTags,
} from '../../features/devices/manageModbusDevice'
import {
  deleteAllAutoFilledModbusDeviceTags,
  deleteModbusDeviceTag,
  updateModbusDeviceTag,
  type DeviceTagUpdate,
} from '../../features/devices/manageDeviceTags'
import { moveModbusDeviceTags } from '../../features/devices/moveDeviceTags'
import { createBaDisconnectTags } from '../../features/baDisconnect/createBaDisconnectTags'
import { createTagsForDevice } from '../../features/tags/createTagsForDevice'
import { createViewComponents } from '../../features/tags/createViewComponents'

export type ProjectManagerTabKey
  = | 'devices'
    | 'floors'
    | 'alarms'
    | 'tag-create'
    | 'tag-add'
    | 'ba-disconnect'

export interface UseProjectManagerOptions {
  config: ParsedFuxaConfig | null
  models: Map<string, ExportViewModel>
  tags: IndexedTag[]
  iconLibrary: IconLibraryEntry[]
  selectedView: FuxaViewSummary | undefined
  selectedModel: ExportViewModel | undefined
  viewNameById: ReadonlyMap<string, string>
  messageApi: MessageInstance
  commitDocumentEdit: (
    base: ParsedFuxaConfig,
    nextRaw: ParsedFuxaConfig['rawConfig'],
    nextModels?: Map<string, ExportViewModel>,
    nextModifiedViewIds?: Set<string>,
  ) => void
  editView: (viewId: string, model: ExportViewModel) => void
}

export function useProjectManager({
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
}: UseProjectManagerOptions) {
  const [deviceManagerOpen, setDeviceManagerOpen] = useState(false)
  const [projectManagerTab, setProjectManagerTab] = useState<ProjectManagerTabKey>('devices')
  const [floorSession, setFloorSession] = useState(0)
  const [tagAddSession, setTagAddSession] = useState(0)
  const [deviceManagerMode, setDeviceManagerMode] = useState<'create' | 'edit'>('edit')
  const [managedDeviceId, setManagedDeviceId] = useState('')
  const [deviceTagSession, setDeviceTagSession] = useState(0)
  const [deviceAddressShiftStep, setDeviceAddressShiftStep] = useState<number | null>(1)

  const modbusDevices = useMemo(
    () => config ? readModbusDevices(config.rawConfig.devices) : [],
    [config],
  )
  const managedDevice = modbusDevices.find((device) => device.id === managedDeviceId)
  const deviceInitialValues = deviceManagerMode === 'edit' && managedDevice
    ? readDeviceFormValues(managedDevice.record)
    : EMPTY_DEVICE_FORM_VALUES
  const managedDeviceTags = useMemo(
    () => managedDevice ? readManagedDeviceTags(managedDevice.record) : [],
    [managedDevice],
  )
  const autoFilledManagedDeviceTags = managedDeviceTags.filter(
    (tag) => tag.description === AUTO_FILLED_TAG_DESCRIPTION,
  )
  const deviceTagMoveTargets = useMemo(() => (
    modbusDevices.filter((device) => device.id !== managedDeviceId && device.id !== '0')
  ), [managedDeviceId, modbusDevices])
  const addressFillState = useMemo(() => {
    if (!config || !managedDevice || deviceManagerMode !== 'edit') return null
    try {
      return { plan: previewModbusAddressFill(config.rawConfig, managedDeviceId) }
    } catch (error) {
      return { error: getErrorMessage(error) }
    }
  }, [config, deviceManagerMode, managedDevice, managedDeviceId])
  const addressFillPlan = addressFillState && 'plan' in addressFillState
    ? addressFillState.plan
    : null
  const addressFillError = addressFillState && 'error' in addressFillState
    ? addressFillState.error
    : null
  const deviceIdsForTagCreate = config
    ? Object.keys(config.rawConfig.devices).filter((id) => id !== '0')
    : []
  const tagCreateDefaultDeviceId = deviceIdsForTagCreate.includes(managedDeviceId)
    ? managedDeviceId
    : deviceIdsForTagCreate[0] ?? ''

  function reportError(action: string, error: unknown) {
    messageApi.error(`${action}：${getErrorMessage(error)}`)
  }

  function resetTagAddSession() {
    setTagAddSession((session) => session + 1)
  }

  function openDeviceManager() {
    setProjectManagerTab('devices')
    setDeviceTagSession((value) => value + 1)
    setFloorSession((value) => value + 1)
    const firstDevice = modbusDevices[0]
    if (firstDevice) {
      setDeviceManagerMode('edit')
      setManagedDeviceId(firstDevice.id)
    } else {
      setDeviceManagerMode('create')
      setManagedDeviceId('')
    }
    setDeviceManagerOpen(true)
  }

  function selectManagedDevice(deviceId: string) {
    const device = modbusDevices.find((candidate) => candidate.id === deviceId)
    if (!device) return
    setDeviceManagerMode('edit')
    setManagedDeviceId(device.id)
    setDeviceTagSession((value) => value + 1)
  }

  function openDeviceTagEditor(tagId: string): boolean {
    const tag = managedDeviceTags.find((candidate) => candidate.id === tagId)
    if (tag) return true
    messageApi.error('找不到要修改的 Tag。')
    return false
  }

  function handleUpdateDeviceTag(values: DeviceTagUpdate, tagId: string): boolean {
    if (!config) return false
    try {
      const nextConfig = updateModbusDeviceTag(
        config.rawConfig,
        managedDeviceId,
        tagId,
        values,
      )
      commitDocumentEdit(config, nextConfig)
      messageApi.success(`已更新 Tag「${values.name.trim()}」。`)
      return true
    } catch (error) {
      reportError('Tag 更新失敗', error)
      return false
    }
  }

  function handleMoveDeviceTags(targetId: string, tagIds: string[]): boolean {
    if (!config || !managedDevice) return false
    if (!targetId) {
      messageApi.error('請選擇目標設備。')
      return false
    }
    try {
      const { config: nextConfig, moved, renamed } = moveModbusDeviceTags(
        config.rawConfig,
        managedDeviceId,
        targetId,
        tagIds,
      )
      commitDocumentEdit(config, nextConfig)
      const renameNote = renamed.length ? `，其中 ${renamed.length} 個因名稱重複已自動改名` : ''
      messageApi.success(`已移動 ${moved} 個 Tag${renameNote}。`)
      return true
    } catch (error) {
      reportError('Tag 移動失敗', error)
      return false
    }
  }

  function handleDeleteDeviceTag(tagId: string) {
    if (!config || !managedDevice) return
    const referencedModels = findTagReferences(models, new Set([tagId]))
    const readonlyReferences = referencedModels.flatMap(({ viewId, components }) => {
      const count = components.filter((component) => component.managed === false).length
      if (!count) return []
      return [`${viewNameById.get(viewId) || viewId} (${count} 個唯讀元件)`]
    })
    if (readonlyReferences.length) {
      messageApi.error(
        `無法刪除此 Tag：以下 View 有無法安全修改的唯讀元件引用：${readonlyReferences.join('、')}`,
      )
      return
    }

    const managedReferenceCount = referencedModels.reduce(
      (count, entry) => count + entry.components.length,
      0,
    )
    const tag = managedDeviceTags.find((candidate) => candidate.id === tagId)
    Modal.confirm({
      title: `確定刪除 Tag「${tag?.name || tagId}」？`,
      content: managedReferenceCount
        ? `此 Tag 被 ${managedReferenceCount} 個受管理元件使用；刪除時會一併移除這些元件。`
        : '此操作無法復原。',
      okText: '刪除 Tag',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk() {
        try {
          const nextConfig = deleteModbusDeviceTag(config.rawConfig, managedDeviceId, tagId)
          const nextModels = new Map(models)
          for (const { viewId, model, components } of referencedModels) {
            const removeKeys = new Set(components.map((component) => component.key))
            nextModels.set(viewId, {
              ...model,
              components: model.components.filter((component) => !removeKeys.has(component.key)),
            })
          }
          commitDocumentEdit(config, nextConfig, nextModels)
          messageApi.success(
            `已刪除 Tag「${tag?.name || tagId}」。`
            + (managedReferenceCount ? `並移除 ${managedReferenceCount} 個相關元件。` : ''),
          )
        } catch (error) {
          reportError('Tag 刪除失敗', error)
        }
      },
    })
  }

  function handleDeleteAutoFilledDeviceTags() {
    if (!config || !managedDevice || !autoFilledManagedDeviceTags.length) return
    const autoFilledTagIds = new Set(autoFilledManagedDeviceTags.map((tag) => tag.id))
    const referencedModels = findTagReferences(models, autoFilledTagIds)
    const readonlyReferences = referencedModels.flatMap(({ viewId, components }) => {
      const count = components.filter((component) => component.managed === false).length
      if (!count) return []
      return [`${viewNameById.get(viewId) || viewId} (${count} 個唯讀元件)`]
    })
    if (readonlyReferences.length) {
      messageApi.error(
        `無法移除補位 Tag：以下 View 有無法安全修改的唯讀元件引用：${readonlyReferences.join('、')}`,
      )
      return
    }

    const managedReferenceCount = referencedModels.reduce(
      (count, entry) => count + entry.components.length,
      0,
    )
    Modal.confirm({
      title: `確定移除設備「${managedDevice.record.name || managedDeviceId}」的所有補位 Tag？`,
      content: managedReferenceCount
        ? `將移除 ${autoFilledManagedDeviceTags.length} 個補位 Tag，並一併移除 ${managedReferenceCount} 個引用它們的受管理元件。此操作無法復原。`
        : `將移除 ${autoFilledManagedDeviceTags.length} 個補位 Tag。此操作無法復原。`,
      okText: '移除補位 Tag',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk() {
        try {
          const result = deleteAllAutoFilledModbusDeviceTags(config.rawConfig, managedDeviceId)
          const nextModels = new Map(models)
          for (const { viewId, model, components } of referencedModels) {
            const removeKeys = new Set(components.map((component) => component.key))
            nextModels.set(viewId, {
              ...model,
              components: model.components.filter((component) => !removeKeys.has(component.key)),
            })
          }
          commitDocumentEdit(config, result.config, nextModels)
          messageApi.success(
            `已移除 ${result.deletedTagIds.length} 個補位 Tag。`
            + (managedReferenceCount ? `並移除 ${managedReferenceCount} 個相關元件。` : ''),
          )
        } catch (error) {
          reportError('補位 Tag 移除失敗', error)
        }
      },
    })
  }

  function startCreateModbusDevice() {
    setDeviceManagerMode('create')
    setManagedDeviceId('')
    setDeviceTagSession((value) => value + 1)
  }

  function handleModbusDeviceSave(values: ModbusDeviceFormValues) {
    if (!config) return
    try {
      const result = saveModbusDevice(
        config.rawConfig,
        deviceManagerMode === 'create' ? '' : managedDeviceId,
        values,
        window.crypto,
      )
      commitDocumentEdit(config, result.config)
      setManagedDeviceId(result.deviceId)
      setDeviceManagerMode('edit')
      messageApi.success(result.created
        ? `已建立設備「${values.name.trim()}」。`
        : `已更新設備「${values.name.trim()}」。`)
      if (result.fill.created.length) {
        messageApi.success(
          `已自動建立 ${result.fill.created.length} 個補位 Tag（${result.fill.startAddress}–${result.fill.endAddress}）。`,
        )
      }
    } catch (error) {
      reportError('設備儲存失敗', error)
    }
  }

  function handleShiftDeviceAddresses(direction: 1 | -1) {
    if (!config || !managedDevice) return
    if (!deviceAddressShiftStep || !Number.isSafeInteger(deviceAddressShiftStep) || deviceAddressShiftStep < 1) {
      messageApi.error('調整數值必須是大於 0 的整數。')
      return
    }
    const delta = direction * deviceAddressShiftStep
    try {
      const shifted = shiftModbusDeviceTags(config.rawConfig, managedDeviceId, delta)
      if (!shifted.count) {
        messageApi.info(shifted.skippedInvalid
          ? `沒有可調整的有效數字 address；另有 ${shifted.skippedInvalid} 個無效 address 保持不變。`
          : '此設備沒有可調整的數字 address。')
        return
      }
      const deltaLabel = delta > 0 ? `+${delta}` : String(delta)
      Modal.confirm({
        title: `確定將設備「${managedDevice.record.name || managedDeviceId}」的 ${shifted.count} 個 Tag address 全部 ${deltaLabel}？`,
        content: '此操作跨所有 memaddress 區段；沒有 address 的 Tag 不變。',
        okText: '調整',
        cancelText: '取消',
        onOk() {
          try {
            commitDocumentEdit(config, shifted.config)
            messageApi.success(
              `已調整 ${shifted.count} 個 Tag address。`
              + (shifted.skippedInvalid ? ` ${shifted.skippedInvalid} 個無效 address 未變更。` : ''),
            )
          } catch (error) {
            reportError('位址調整已取消', error)
          }
        },
      })
    } catch (error) {
      reportError('位址調整已取消', error)
    }
  }

  function handleFillDeviceAddresses() {
    if (!config || !managedDevice) return
    try {
      const plan = previewModbusAddressFill(config.rawConfig, managedDeviceId)
      if (!plan.hasAnchor) {
        messageApi.warning('目前沒有可作為起點的 Tag；新增第一個 Tag 後才能自動補位。')
        return
      }
      if (!plan.missing.length) {
        messageApi.info('指定範圍內沒有缺漏位址。')
        return
      }
      Modal.confirm({
        title: '自動補位缺漏位址',
        content: `將在 ${plan.memaddress} 位址區段建立 ${plan.missing.length} 個補位 Tag（${plan.startAddress}–${plan.endAddress}），確定繼續？`,
        okText: '補位',
        cancelText: '取消',
        onOk() {
          try {
            const result = fillModbusDeviceAddressGaps(config.rawConfig, managedDeviceId, window.crypto)
            commitDocumentEdit(config, result.config)
            messageApi.success(`已建立 ${result.fill.created.length} 個補位 Tag。`)
          } catch (error) {
            reportError('Modbus 位址補位失敗', error)
          }
        },
      })
    } catch (error) {
      reportError('Modbus 位址補位失敗', error)
    }
  }

  function handleDeleteManagedDevice() {
    if (!config || !managedDevice || managedDeviceId === '0') return
    const linkedViews: string[] = []
    for (const [viewId, model] of models) {
      const count = model.components.filter((component) => {
        const tag = tags.find((candidate) => candidate.id === component.tagId)
        return tag?.deviceId === managedDeviceId
      }).length
      if (count) linkedViews.push(`View「${viewNameById.get(viewId) || viewId}」(${count} 個元件)`)
    }
    const warning = linkedViews.length
      ? `以下 View 使用此設備的 Tag，刪除後會留下無效 Tag 參照：${linkedViews.join('、')}`
      : undefined
    Modal.confirm({
      title: `確定刪除設備「${managedDevice.record.name || managedDeviceId}」及其所有 Tag 嗎？`,
      content: warning,
      okText: '刪除',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk() {
        try {
          const nextConfig = deleteManagedDevice(config.rawConfig, managedDeviceId)
          commitDocumentEdit(config, nextConfig)
          const fallback = modbusDevices.find((candidate) => candidate.id !== managedDeviceId)
          if (fallback) selectManagedDevice(fallback.id)
          else {
            setDeviceManagerMode('create')
            setManagedDeviceId('')
            setDeviceTagSession((value) => value + 1)
          }
          messageApi.success('已刪除設備及其系統連線 Tag。')
        } catch (error) {
          reportError('設備刪除失敗', error)
        }
      },
    })
  }

  function openBatchAddTab() {
    setTagAddSession((session) => session + 1)
    setProjectManagerTab('tag-add')
    setDeviceManagerOpen(true)
  }

  function openTagCreateTab() {
    if (!config) return
    setProjectManagerTab('tag-create')
    setDeviceManagerOpen(true)
  }

  function handleCreateTags(request: {
    deviceId: string
    memaddress: string
    specs: TagBatchSpec[]
    alsoAddView: boolean
  }): number | null {
    if (!config) return null
    const { deviceId, memaddress, specs, alsoAddView } = request
    const device = config.rawConfig.devices[deviceId]
    const deviceName = isRecord(device) && typeof device.name === 'string' ? device.name : ''

    try {
      const result = createTagsForDevice(
        config.rawConfig,
        deviceId,
        specs,
        window.crypto,
      )
      const nextModels = new Map(models)
      let addedToViewCount = 0
      if (alsoAddView && selectedView && selectedModel) {
        const createdIds = new Set(result.created.map((tag) => tag.id))
        const createdTags = [...buildTagIndex(result.config).values()]
          .filter((tag) => createdIds.has(tag.id))
        const coilSwitchTagIds = new Set(createdTags
          .filter((tag) => isCoilTag(tag) && isBooleanTag(tag))
          .map((tag) => tag.id))
        nextModels.set(selectedView.id, createViewComponents(
          result.config,
          selectedModel,
          nextModels,
          createdTags,
          createBrowserSvgParserDeps(),
          'rect',
          [],
          coilSwitchTagIds,
        ))
        addedToViewCount = createdTags.length
      }
      commitDocumentEdit(config, result.config, nextModels)
      const autoFillMessage = result.autoFilled.length
        ? `，並自動補齊 ${result.autoFilled.length} 個地址`
        : ''
      const viewMessage = addedToViewCount
        ? `，並加入目前 View ${addedToViewCount} 個元件`
        : ''
      messageApi.success(
        `已為設備「${deviceName || deviceId}」批次建立 ${result.created.length} 個 Tag${autoFillMessage}${viewMessage}。`,
      )
      return getNextAvailableAddress(result.config.devices[deviceId], memaddress)
    } catch (error) {
      reportError('批次建立 Tag 失敗', error)
      return null
    }
  }

  function handleCreateBaDisconnectTags(
    request: { deviceId: string; stations: Array<{ name: string; address: number | null }> },
  ) {
    if (!config) return null
    try {
      const result = createBaDisconnectTags(
        config.rawConfig,
        request.deviceId,
        request.stations,
        window.crypto,
      )
      commitDocumentEdit(config, result.config)
      messageApi.success(`已建立 ${result.created.length} 個 BA 斷線 Tag。`)
      return result.created
    } catch (error) {
      messageApi.error(`建立 BA 斷線 Tag 失敗：${getErrorMessage(error)}`)
      return null
    }
  }

  function handleBatchAdd({ tagIds, graphic, coilSwitchEnabled }: {
    tagIds: Set<string>
    graphic: string
    coilSwitchEnabled: boolean
  }) {
    if (!config || !selectedView || !selectedModel) return
    const selectedTags = tags.filter((tag) => tagIds.has(tag.id))
    const selectedCoilTags = selectedTags.filter(isCoilTag)
    const selectedCoilSwitchTags = selectedCoilTags.filter(isBooleanTag)
    if (!selectedTags.length) {
      messageApi.warning('請至少選取一個 Tag。')
      return
    }
    if (graphic.startsWith('multi:')
        && selectedTags.some((tag) => !isBooleanTag(tag))) {
      messageApi.warning('多狀態圖示組只能套用至 Boolean Tag；請調整選取的 Tag。')
      return
    }
    if (coilSwitchEnabled
        && selectedCoilTags.some((tag) => !isBooleanTag(tag))) {
      messageApi.warning('Coil Switch 需要 Boolean Tag；請取消選取型別不符的 Coil Tag，或關閉 Coil Switch 選項。')
      return
    }

    try {
      const switchTagIds = coilSwitchEnabled
        ? new Set(selectedCoilSwitchTags.map((tag) => tag.id))
        : new Set<string>()
      const nextModels = createViewComponents(
        config.rawConfig,
        selectedModel,
        models,
        selectedTags,
        createBrowserSvgParserDeps(),
        graphic,
        iconLibrary,
        switchTagIds,
      )
      editView(selectedView.id, nextModels)
      setDeviceManagerOpen(false)
      messageApi.success(`已加入 ${selectedTags.length} 筆 Tag 元件。`)
    } catch (error) {
      reportError('批次加入 Tag 失敗', error)
    }
  }

  return {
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
  }
}
