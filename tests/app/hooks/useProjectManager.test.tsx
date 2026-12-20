// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import type { MessageInstance } from 'antd/es/message/interface'
import { describe, expect, it, vi } from 'vitest'
import { useProjectManager } from '../../../src/app/hooks/useProjectManager'
import { createEmptyFuxaConfig } from '../../../src/domain/config/createEmptyFuxaConfig'
import { parseFuxaConfig } from '../../../src/domain/config/parseFuxaConfig'
import { parseTagBatchInput } from '../../../src/domain/tags/batch'
import { buildTagIndex } from '../../../src/domain/tags/index'
import { createEmptyViewModel } from '../../../src/features/views/createViewModel'
import { makeTag } from '../../helpers/uiFixtures'

function makeSetup(includeDevice = true) {
  const raw = createEmptyFuxaConfig()
  if (includeDevice) {
    raw.devices['device-1'] = {
      id: 'device-1',
      name: 'PLC',
      type: 'ModbusTCP',
      enabled: true,
      property: { address: '127.0.0.1:502', addressCount: 3 },
      tags: {
        'tag-1': {
          id: 'tag-1',
          name: 'Pump',
          type: 'Bool',
          memaddress: '000000',
          address: 10,
        },
      },
    }
  }
  const config = parseFuxaConfig(JSON.stringify(raw))
  const viewId = config.views[0]!.id
  const models = new Map([[viewId, createEmptyViewModel(config.rawConfig, viewId)]])
  const tags = [...buildTagIndex(config.rawConfig).values()]
  const messageApi = {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  } as unknown as MessageInstance
  const commitDocumentEdit = vi.fn()
  const editView = vi.fn()
  return {
    config,
    viewId,
    tags,
    messageApi,
    commitDocumentEdit,
    editView,
    options: {
      config,
      models,
      tags,
      iconLibrary: [],
      selectedView: config.views[0],
      selectedModel: models.get(viewId),
      viewNameById: new Map([[viewId, config.views[0]!.name]]),
      messageApi,
      commitDocumentEdit,
      editView,
    },
  }
}

describe('useProjectManager', () => {
  it('opens the device manager with the first Modbus device selected', () => {
    const { options, tags } = makeSetup()
    const { result } = renderHook(() => useProjectManager(options))

    expect(result.current.modbusDevices).toHaveLength(1)
    act(() => result.current.openDeviceManager())
    expect(result.current.deviceManagerOpen).toBe(true)
    expect(result.current.projectManagerTab).toBe('devices')
    expect(result.current.deviceManagerMode).toBe('edit')
    expect(result.current.managedDeviceId).toBe('device-1')
    expect(result.current.managedDeviceTags.map((tag) => tag.name)).toEqual(['Pump'])
    expect(result.current.openDeviceTagEditor('tag-1')).toBe(true)
    expect(result.current.openDeviceTagEditor('missing')).toBe(false)
    expect(result.current.tagCreateDefaultDeviceId).toBe('device-1')

    expect(tags.find((tag) => tag.id === 'tag-1')).toBeDefined()
  })

  it('starts in create mode when no Modbus device exists and guards tag creation', () => {
    const { options, messageApi } = makeSetup(false)
    const { result } = renderHook(() => useProjectManager(options))

    act(() => result.current.openDeviceManager())
    expect(result.current.deviceManagerMode).toBe('create')
    expect(result.current.managedDeviceId).toBe('')
    act(() => result.current.openBatchAddTab())
    expect(result.current.deviceManagerOpen).toBe(true)
    expect(result.current.projectManagerTab).toBe('tag-add')
    expect(result.current.deviceManagerMode).toBe('create')

    const { result: noConfig } = renderHook(() => useProjectManager({
      ...options,
      config: null,
    }))
    act(() => noConfig.current.openTagCreateTab())
    expect(noConfig.current.deviceManagerOpen).toBe(false)
    expect(messageApi.error).not.toHaveBeenCalled()
  })

  it('creates a Modbus device, updates a tag, and creates batch tags', () => {
    const { options, messageApi, commitDocumentEdit } = makeSetup()
    const { result } = renderHook(() => useProjectManager(options))

    act(() => result.current.startCreateModbusDevice())
    expect(result.current.deviceManagerMode).toBe('create')
    act(() => result.current.handleModbusDeviceSave({
      name: 'New Device',
      address: '127.0.0.1:503',
      addressCount: 0,
      slaveid: 1,
      enabled: true,
      polling: 200,
    }))
    expect(commitDocumentEdit).toHaveBeenCalledTimes(1)
    expect(messageApi.success).toHaveBeenCalledWith('已建立設備「New Device」。')
    expect(result.current.deviceManagerMode).toBe('edit')
    expect(result.current.managedDeviceId).not.toBe('')

    act(() => result.current.openDeviceManager())
    act(() => result.current.handleUpdateDeviceTag({
      name: 'Renamed',
      address: 11,
      type: 'Bool',
      memaddress: '000000',
      description: '',
      floor: '',
    }, 'tag-1'))
    expect(commitDocumentEdit).toHaveBeenCalledTimes(2)
    expect(messageApi.success).toHaveBeenCalledWith('已更新 Tag「Renamed」。')

    let nextAddress: number | null | undefined
    act(() => {
      nextAddress = result.current.handleCreateTags({
        deviceId: 'device-1',
        memaddress: '000000',
        specs: parseTagBatchInput('New Tag', {
          startAddress: 11,
          defaultMemAddress: '000000',
        }),
        alsoAddView: false,
      })
    })
    expect(commitDocumentEdit).toHaveBeenCalledTimes(3)
    expect(nextAddress).toBe(13)
    expect(messageApi.success).toHaveBeenCalledWith(expect.stringContaining('批次建立 1 個 Tag'))
  })

  it('validates batch add selections', () => {
    const { options, messageApi } = makeSetup()
    const { result } = renderHook(() => useProjectManager(options))

    act(() => result.current.handleBatchAdd({
      tagIds: new Set(),
      graphic: 'rect',
      coilSwitchEnabled: false,
    }))
    expect(messageApi.warning).toHaveBeenCalledWith('請至少選取一個 Tag。')

    act(() => result.current.handleBatchAdd({
      tagIds: new Set(['tag-1']),
      graphic: 'multi:missing',
      coilSwitchEnabled: false,
    }))
    expect(messageApi.warning).toHaveBeenCalledTimes(1)
    expect(options.editView).not.toHaveBeenCalled()
  })

  it('creates BA disconnect tags and reports failures', () => {
    const { options, messageApi, commitDocumentEdit } = makeSetup()
    const { result } = renderHook(() => useProjectManager(options))

    let created: unknown
    act(() => {
      created = result.current.handleCreateBaDisconnectTags({
        deviceId: 'device-1',
        stations: [{ name: 'Station', address: 1 }],
      })
    })
    expect(Array.isArray(created)).toBe(true)
    expect((created as unknown[]).length).toBe(1)
    expect(commitDocumentEdit).toHaveBeenCalledOnce()
    expect(messageApi.success).toHaveBeenCalledWith('已建立 1 個 BA 斷線 Tag。')

    let failed: unknown
    act(() => {
      failed = result.current.handleCreateBaDisconnectTags({
        deviceId: 'missing',
        stations: [{ name: 'Station', address: 1 }],
      })
    })
    expect(failed).toBeNull()
    expect(messageApi.error).toHaveBeenCalledWith(expect.stringContaining('建立 BA 斷線 Tag 失敗：'))
  })

  it('supports manual test fixtures for tags', () => {
    expect(makeTag().id).toBe('tag-1')
  })
})
