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
    expect(screen.getByText(/消防、CO2/)).toBeTruthy()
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

  it('shows both keyword tables in traditional Chinese only', () => {
    renderDialog()

    expect(screen.getByText(/發電機、電瓶、油箱/)).toBeTruthy()
    expect(screen.getByText(/電梯、昇降、升降/)).toBeTruthy()
    expect(screen.getByText(/紅外線/)).toBeTruthy()
    expect(screen.getByText(/通訊、離線/)).toBeTruthy()
    expect(screen.getByText(/照明、燈/)).toBeTruthy()

    for (const simplified of ['发电机', '电梯', '红外线', '通讯', '离线', '灯']) {
      expect(screen.queryByText(new RegExp(simplified))).toBeNull()
    }
  })

  it('separates matched and unmatched devices with tabs', () => {
    renderDialog()

    expect(screen.getByRole('tab', { name: '已配對 0' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: '找不到對應 3' })).toBeTruthy()
    expect(screen.queryByLabelText('B1F泵浦 圖示組')).toBeNull()

    fireEvent.click(screen.getByRole('tab', { name: '找不到對應 3' }))

    expect(screen.getByLabelText('B1F消防泵 圖示組')).toBeTruthy()
    expect(screen.getByLabelText('B1F泵浦 圖示組')).toBeTruthy()
    expect(screen.getByLabelText('一般點位 圖示組')).toBeTruthy()
  })

  it('puts devices with missing state tags into the unmatched tab', () => {
    const generatorIcon = {
      id: 'set-generator',
      name: '發電機',
      type: 'multi-state' as const,
      normal: { id: 'gen-normal', mimeType: 'image/png' as const, dataUrl: 'data:image/png;base64,AA==' },
      states: [
        {
          key: 'run',
          name: '運轉',
          asset: { id: 'gen-run', mimeType: 'image/png' as const, dataUrl: 'data:image/png;base64,BB==' },
        },
        {
          key: 'fault',
          name: '異常',
          asset: { id: 'gen-fault', mimeType: 'image/png' as const, dataUrl: 'data:image/png;base64,CC==' },
        },
      ],
    }
    renderDialog({
      tags: [makeTag('g1', 'B1F發電機運轉')],
      iconLibrary: [generatorIcon],
    })

    expect(screen.getByRole('tab', { name: '已配對 0' })).toBeTruthy()
    expect(screen.getByRole('tab', { name: '找不到對應 1' })).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: '找不到對應 1' }))

    expect(screen.getByLabelText('B1F發電機 圖示組')).toBeTruthy()
    expect(screen.getByText(/缺少狀態 Tag：異常/)).toBeTruthy()
  })

  it('lists the static state keywords read-only', () => {
    renderDialog()

    expect(screen.getByText('狀態關鍵字對應表')).toBeTruthy()
    expect(screen.getByText(/狀態表固定寫在工具中/)).toBeTruthy()
    expect(screen.getByText('1. 運轉')).toBeTruthy()
    expect(screen.getByText(/運轉、運行/)).toBeTruthy()
  })
})
