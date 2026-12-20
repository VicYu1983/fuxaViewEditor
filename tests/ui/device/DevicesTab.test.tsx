// @vitest-environment jsdom
import { createRef } from 'react'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ModbusDeviceFormValues } from '../../../src/domain/devices/readModbusDevices'
import {
  DevicesTab,
  type DevicesTabHandle,
  type DevicesTabProps,
} from '../../../src/ui/device/DevicesTab'

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', ResizeObserverStub)
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
})

const deviceInitialValues: ModbusDeviceFormValues = {
  name: 'PLC-A',
  address: '192.168.1.20:502',
  addressCount: 16,
  slaveid: 3,
  enabled: false,
  polling: 500,
}

function makeProps(overrides: Partial<DevicesTabProps> = {}): DevicesTabProps {
  return {
    mode: 'edit',
    managedDeviceId: 'dev-1',
    devices: [{ id: 'dev-1', record: { name: 'PLC-A', type: 'ModbusTCP' } }],
    managedDevice: { id: 'dev-1', record: { name: 'PLC-A', type: 'ModbusTCP' } },
    managedDeviceTags: [],
    autoFilledTagCount: 0,
    duplicateTagGroups: [],
    duplicateTagIds: new Set<string>(),
    moveTargets: [],
    existingTags: [],
    canBatchAddTags: false,
    canBatchCreateTags: false,
    addressFillPlan: null,
    addressFillError: null,
    addressShiftStep: 1,
    deviceInitialValues,
    deviceTagSession: 0,
    onSelectDevice: vi.fn(),
    onCreateDevice: vi.fn(),
    onOpenBatchAddTags: vi.fn(),
    onOpenTagCreate: vi.fn(),
    onAddressShiftStepChange: vi.fn(),
    onShiftAddresses: vi.fn(),
    onFillAddresses: vi.fn(),
    onDeleteAutoFilledTags: vi.fn(),
    onDeleteDevice: vi.fn(),
    onSaveDevice: vi.fn(),
    onPrepareTagEdit: vi.fn(() => true),
    onUpdateTag: vi.fn(() => true),
    onMoveTags: vi.fn(() => true),
    onDeleteTag: vi.fn(),
    ...overrides,
  }
}

describe('DevicesTab', () => {
  afterEach(() => {
    cleanup()
  })

  it('fills the device form with the supplied initial values', () => {
    render(<DevicesTab {...makeProps()} />)
    expect((screen.getByLabelText('設備名稱') as HTMLInputElement).value).toBe('PLC-A')
    expect((screen.getByLabelText('連線位址 (IP:Port)') as HTMLInputElement).value)
      .toBe('192.168.1.20:502')
    expect((screen.getByLabelText('地址數量（0 表示不自動補位）') as HTMLInputElement).value)
      .toBe('16')
    expect((screen.getByLabelText('站號 (Unit ID)') as HTMLInputElement).value).toBe('3')
    expect((screen.getByLabelText('輪詢週期 (ms)') as HTMLInputElement).value).toBe('500')
    expect((screen.getByLabelText('啟用設備') as HTMLInputElement).checked).toBe(false)
  })

  it('submits the device form through its imperative handle', async () => {
    const props = makeProps()
    const ref = createRef<DevicesTabHandle>()
    render(<DevicesTab ref={ref} {...props} />)
    await act(async () => {
      ref.current?.submit()
    })
    await waitFor(() => {
      expect(props.onSaveDevice).toHaveBeenCalledWith(deviceInitialValues)
    })
  })
})
