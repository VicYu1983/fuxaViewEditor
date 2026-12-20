// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { PreviewPanel, type PreviewPanelProps } from '../../../src/ui/preview/PreviewPanel'

function makeProps(overrides: Partial<PreviewPanelProps> = {}): PreviewPanelProps {
  return {
    preview: null,
    realtime: true,
    onRealtimeChange: vi.fn(),
    onRefresh: vi.fn(),
    hasSelection: true,
    viewName: 'Main',
    stale: false,
    ...overrides,
  }
}

function renderPanel(overrides: Partial<PreviewPanelProps> = {}) {
  const props = makeProps(overrides)
  const view = render(<PreviewPanel {...props} />)
  return { ...props, ...view }
}

describe('PreviewPanel', () => {
  it('shows the empty state and controls when no preview exists', () => {
    const onRefresh = vi.fn()
    const { container, onRealtimeChange } = renderPanel({ onRefresh })

    expect(screen.getByText('正在產生預覽…')).toBeTruthy()
    expect(screen.getByText('即時預覽')).toBeTruthy()
    const refresh = screen.getByRole('button', { name: /更新預覽/ }) as HTMLButtonElement
    expect(refresh.disabled).toBe(false)
    fireEvent.click(refresh)
    expect(onRefresh).toHaveBeenCalledTimes(1)

    expect(screen.getByText('即時')).toBeTruthy()
    const switchControl = screen.getByRole('switch', { name: '即時更新 SVG 預覽' })
    fireEvent.click(switchControl)
    expect(onRealtimeChange).toHaveBeenCalledWith(false, expect.anything())
    expect(container.querySelector('.preview-card')).toBeTruthy()
  })

  it('explains the manual and missing-selection states', () => {
    const { rerender } = renderPanel({ realtime: false, stale: true })
    expect(screen.getByText('請按「更新預覽」產生預覽。')).toBeTruthy()
    expect(screen.getByText('預覽尚未更新')).toBeTruthy()

    const realtimeProps = makeProps({ realtime: true, stale: true })
    rerender(<PreviewPanel {...realtimeProps} />)
    expect(screen.getByText('預覽更新中')).toBeTruthy()

    const noSelection = makeProps({ hasSelection: false })
    rerender(<PreviewPanel {...noSelection} />)
    expect(screen.getByText('尚無可預覽的 View。')).toBeTruthy()
    expect((screen.getByRole('button', { name: /更新預覽/ }) as HTMLButtonElement).disabled)
      .toBe(true)
  })

  it('reports preview dimensions, outside-canvas warning and errors', () => {
    const { rerender } = renderPanel({
      preview: { width: 1024, height: 768, outsideCanvas: true, svgMarkup: '<svg></svg>' },
    })
    expect(screen.getByText('1024 × 768')).toBeTruthy()
    expect(screen.getByText('排列超出畫布')).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Main 唯讀 SVG 預覽' })).toBeTruthy()

    rerender(<PreviewPanel {...makeProps({
      preview: { width: 100, height: 100, error: '預覽壞了' },
    })} />)
    expect(screen.getByText('無法顯示預覽')).toBeTruthy()
    expect(screen.getByText('預覽壞了')).toBeTruthy()
  })

  it('selects a preview tag and clears the selection when the preview changes', () => {
    const markup = '<svg><g data-preview-tag-id="t1" data-preview-tag-label="Pump1"><rect id="r" width="10" height="10"/></g></svg>'
    const { container, rerender } = renderPanel({
      preview: { width: 800, height: 600, svgMarkup: markup },
    })

    expect(screen.queryByText(/已選取 Tag/)).toBeNull()
    const target = container.querySelector('[data-preview-tag-id="t1"]')
    expect(target).toBeTruthy()
    fireEvent.click(target!)
    expect(screen.getByText('已選取 Tag：Pump1（t1）')).toBeTruthy()

    fireEvent.click(container.querySelector('.svg-preview') as Element)
    expect(screen.getByText('已選取 Tag：Pump1（t1）')).toBeTruthy()

    rerender(<PreviewPanel {...makeProps({
      preview: { width: 800, height: 600, svgMarkup: markup },
    })} />)
    expect(screen.queryByText(/已選取 Tag/)).toBeNull()
  })
})
