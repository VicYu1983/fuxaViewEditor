// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { IndexedTag } from '../../../src/domain/tags/index'
import { AutoViewDialog } from '../../../src/ui/view/AutoViewDialog'

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', ResizeObserverStub)

function makeTag(id: string, name: string): IndexedTag {
  return {
    id,
    name,
    type: 'Bool',
    memaddress: '100',
    deviceId: 'dev-1',
    deviceName: 'DevA',
    floor: '',
    record: {},
  } as unknown as IndexedTag
}

const tags = [
  makeTag('t1', 'B1F消防泵運轉'),
  makeTag('t2', 'B1F泵浦運轉'),
  makeTag('t3', '一般點位'),
]

function renderDialog(overrides: Partial<Parameters<typeof AutoViewDialog>[0]> = {}) {
  const onApply = vi.fn()
  const onCancel = vi.fn()
  render(
    <AutoViewDialog
      open
      tags={tags}
      onApply={onApply}
      onCancel={onCancel}
      {...overrides}
    />,
  )
  return { onApply, onCancel }
}

describe('AutoViewDialog', () => {
  afterEach(() => {
    cleanup()
  })

  it('shows the static mapping and a live preview of groups and unclassified tags', () => {
    renderDialog()

    expect(screen.getByText('分類對應表')).toBeTruthy()
    expect(screen.getByText(/分類表固定寫在工具中/)).toBeTruthy()
    expect(screen.getByText('1. 消防系統')).toBeTruthy()
    expect(screen.getByText(/消防、co2/)).toBeTruthy()
    expect(screen.getAllByText('未分類').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: '清除並建立 3 個 View' })).toBeTruthy()
  })

  it('applies the mapping and options', () => {
    const { onApply } = renderDialog()

    fireEvent.click(screen.getByRole('checkbox', { name: 'Boolean Coil 建立 Switch' }))
    fireEvent.click(screen.getByRole('button', { name: '清除並建立 3 個 View' }))

    expect(onApply).toHaveBeenCalledTimes(1)
    expect(onApply.mock.calls[0]?.[0]).toEqual({
      includeAutoFilled: false,
      coilSwitchEnabled: false,
      stateMapping: expect.any(Array),
      iconOverrides: {},
    })
  })

  it('shows a read-only BA preview row and keeps its stations out of classification', () => {
    const baTags = [makeTag('ba1', '站點1'), makeTag('ba2', '站點2-斷綫')]
    renderDialog({
      tags: [...tags, ...baTags],
      baStations: baTags,
      baIcon: {
        id: 'icon-router',
        name: '路由器',
        type: 'pair',
        normal: { id: 'router-n', mimeType: 'image/png', dataUrl: 'data:image/png;base64,AA==' },
        alarm: { id: 'router-a', mimeType: 'image/png', dataUrl: 'data:image/png;base64,BB==' },
      },
    })

    expect(screen.getByText(/BA 站點 2 筆/)).toBeTruthy()
    expect(screen.getByText('BA模組狀態')).toBeTruthy()
    expect(screen.getByText(/固定使用「路由器」/)).toBeTruthy()
    expect(screen.queryByText(/已排除 2 筆自動補位/)).toBeNull()
    expect(screen.getByRole('button', { name: '清除並建立 4 個 View' })).toBeTruthy()
    expect(screen.queryByLabelText('站點1-斷綫 圖示組')).toBeNull()
  })

  it('warns and skips the BA view when the router icon is missing', () => {
    const baTags = [makeTag('ba1', '站點1')]
    renderDialog({ tags: [...tags, ...baTags], baStations: baTags })

    expect(screen.getByText(/找不到「路由器」/)).toBeTruthy()
    expect(screen.getByRole('button', { name: '清除並建立 3 個 View' })).toBeTruthy()
  })

  it('excludes connection status and voice bridge tags from the preview', () => {
    const systemTags = [
      makeTag('status', 'PLC Connection Status'),
      makeTag('voiceOn', 'voiceOn'),
      makeTag('voiceMessage', 'voiceMessage'),
      makeTag('voiceRepeat', 'voiceRepeat'),
    ]
    renderDialog({ tags: [...tags, ...systemTags] })

    expect(screen.getByText(/已排除 4 個系統 Tag/)).toBeTruthy()
    expect(screen.queryByText('voiceOn')).toBeNull()
    expect(screen.getByRole('button', { name: '清除並建立 3 個 View' })).toBeTruthy()
  })

  it('lists the static keywords, including the new 押扣 and generator entries', () => {
    renderDialog()

    expect(screen.getByText(/押扣/)).toBeTruthy()
    expect(screen.getByText(/電瓶/)).toBeTruthy()
    expect(screen.getByText(/油箱/)).toBeTruthy()
  })

  it('disables apply when the state mapping is invalid', () => {
    renderDialog({
      stateMapping: [{ state: '', keywords: [] }],
    })

    expect(screen.getByText('狀態表需要修正')).toBeTruthy()
    expect((screen.getByRole('button', { name: /清除並建立/ }) as HTMLButtonElement).disabled)
      .toBe(true)
  })
})
