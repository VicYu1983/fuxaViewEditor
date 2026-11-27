// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ParsedFuxaConfig } from '../../../src/domain/config/types'
import { BaDisconnectTab } from '../../../src/ui/device/BaDisconnectTab'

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

function makeParsed(deviceCount = 1): ParsedFuxaConfig {
  const devices: Record<string, unknown> = {
    '0': { id: '0', name: 'FUXA', type: 'FuxaServer', tags: {} },
  }
  for (let index = 1; index <= deviceCount; index += 1) {
    devices[`ba${index}`] = {
      id: `ba${index}`,
      name: `BA總線${index}`,
      type: 'ModbusTCP',
      tags: {},
    }
  }
  return { rawConfig: { devices, hmi: { views: [] } } } as unknown as ParsedFuxaConfig
}

describe('BaDisconnectTab', () => {
  afterEach(() => {
    cleanup()
  })

  it('adds default station rows and submits only uncreated rows', () => {
    const onCreate = vi.fn(() => [
      { name: '站點1', address: 3001, tagId: 't1' },
      { name: '站點2', address: 3002, tagId: 't2' },
    ])
    render(<BaDisconnectTab config={makeParsed()} onCreate={onCreate} />)

    expect(screen.getByText('尚未新增站臺')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '新增站臺' }))
    fireEvent.click(screen.getByRole('button', { name: '新增站臺' }))

    expect((screen.getByLabelText('站臺名稱 1') as HTMLInputElement).value).toBe('站點1')
    expect((screen.getByLabelText('站臺名稱 2') as HTMLInputElement).value).toBe('站點2')
    const addresses = screen.getAllByRole('spinbutton') as HTMLInputElement[]
    expect(addresses.map((input) => input.value)).toEqual(['3001', '3002'])

    fireEvent.click(screen.getByRole('button', { name: /建立斷線 Tag/ }))
    expect(onCreate).toHaveBeenCalledWith({
      deviceId: 'ba1',
      stations: [
        { name: '站點1', address: 3001 },
        { name: '站點2', address: 3002 },
      ],
    })

    expect(screen.getAllByText('已建立')).toHaveLength(2)
    const createButton = screen.getByRole('button', { name: /建立斷線 Tag/ }) as HTMLButtonElement
    expect(createButton.disabled).toBe(true)
    expect((screen.getByLabelText('站臺名稱 1') as HTMLInputElement).disabled).toBe(true)
  })

  it('locks creation when the project has multiple ModbusTCP devices', () => {
    render(<BaDisconnectTab config={makeParsed(2)} onCreate={vi.fn()} />)

    expect(screen.getByText(/2 台 ModbusTCP 設備/)).toBeTruthy()
    const addButton = screen.getByRole('button', { name: '新增站臺' }) as HTMLButtonElement
    const createButton = screen.getByRole('button', { name: /建立斷線 Tag/ }) as HTMLButtonElement
    expect(addButton.disabled).toBe(true)
    expect(createButton.disabled).toBe(true)
  })
})
