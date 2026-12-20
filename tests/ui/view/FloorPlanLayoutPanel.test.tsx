// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_FLOOR_GROUP_FRAME } from '../../../src/domain/layout/floorGroupFrame'
import { DEFAULT_GRID } from '../../../src/domain/layout/gridSettings'
import { FloorPlanLayoutPanel } from '../../../src/ui/view/FloorPlanLayoutPanel'
import { FloorPlanViewCard } from '../../../src/ui/view/FloorPlanViewCard'

function makeProps(overrides: Partial<Parameters<typeof FloorPlanLayoutPanel>[0]> = {}) {
  return {
    model: {
      components: [
        { key: 'c1', tagId: 't1', label: 'Pump 1', managed: true },
        { key: 'c2', tagId: 't2', label: 'Pump 2', managed: false },
      ],
      grid: { ...DEFAULT_GRID },
    },
    profile: { width: 800, height: 600 },
    tags: new Map([
      ['t1', { name: 'Pump 1', floor: '1F' }],
      ['t2', { name: 'Pump 2', floor: '1F' }],
    ]),
    floorGroupFrame: { ...DEFAULT_FLOOR_GROUP_FRAME },
    floorPlanImage: null,
    onMoveTag: vi.fn(),
    ...overrides,
  }
}

describe('FloorPlanLayoutPanel', () => {
  it('renders movables, floor titles and the plan image', () => {
    const { container } = render(<FloorPlanLayoutPanel {...makeProps({
      floorPlanImage: {
        mimeType: 'image/png',
        dataUrl: 'data:image/png;base64,AAAA',
        width: 100,
        height: 100,
      },
    })} />)

    expect(screen.getByText('平面圖 Tag 配置')).toBeTruthy()
    expect(container.querySelector('image')?.getAttribute('href')).toBe('data:image/png;base64,AAAA')
    expect(container.querySelectorAll('g[data-tag-id]')).toHaveLength(1)
    expect(screen.getByText('Pump 1')).toBeTruthy()
    expect(screen.queryByText('此 View 沒有可拖拉的 Tag。')).toBeNull()
  })

  it('shows the empty hint when there are no movable tags', () => {
    render(<FloorPlanLayoutPanel {...makeProps({
      model: {
        components: [{ key: 'c2', tagId: 't2', label: 'Pump 2', managed: false }],
        grid: { ...DEFAULT_GRID },
      },
    })} />)

    expect(screen.getByText('此 View 沒有可拖拉的 Tag。')).toBeTruthy()
  })

  it('reports pointer drag offsets in SVG coordinates', () => {
    const onMoveTag = vi.fn()
    const capture = vi.fn()
    Object.defineProperty(Element.prototype, 'setPointerCapture', {
      configurable: true,
      value: capture,
    })
    const { container } = render(<FloorPlanLayoutPanel {...makeProps({ onMoveTag })} />)
    const target = container.querySelector('g[data-tag-id="t1"]') as Element
    const svg = container.querySelector('svg') as SVGSVGElement

    fireEvent.pointerDown(target, { pointerId: 7, clientX: 10, clientY: 20 })
    expect(capture).toHaveBeenCalledWith(7)
    fireEvent.pointerMove(svg, { pointerId: 7, clientX: 22.34, clientY: 15.66 })
    fireEvent.pointerUp(svg, { pointerId: 7, clientX: 22.34, clientY: 15.66 })

    expect(onMoveTag).toHaveBeenCalledWith('t1', 12.3, -4.3)
    delete (Element.prototype as unknown as { setPointerCapture?: unknown }).setPointerCapture
  })

  it('ignores pointer releases without a drag and drops zero-distance drags', () => {
    const onMoveTag = vi.fn()
    Object.defineProperty(Element.prototype, 'setPointerCapture', {
      configurable: true,
      value: vi.fn(),
    })
    const { container } = render(<FloorPlanLayoutPanel {...makeProps({ onMoveTag })} />)
    const target = container.querySelector('g[data-tag-id="t1"]') as Element
    const svg = container.querySelector('svg') as SVGSVGElement

    fireEvent.pointerUp(svg, { pointerId: 1, clientX: 10, clientY: 10 })
    fireEvent.pointerDown(target, { pointerId: 1, clientX: 10, clientY: 20 })
    fireEvent.pointerUp(svg, { pointerId: 1, clientX: 10, clientY: 20 })
    expect(onMoveTag).not.toHaveBeenCalled()
    delete (Element.prototype as unknown as { setPointerCapture?: unknown }).setPointerCapture
  })
})

describe('FloorPlanViewCard', () => {
  it('toggles the floor plan setting', () => {
    const onChange = vi.fn()
    render(<FloorPlanViewCard floorPlan={false} onChange={onChange} />)

    expect(screen.getByText('平面圖 View')).toBeTruthy()
    const toggle = screen.getByRole('switch', { name: '平面圖 View' })
    fireEvent.click(toggle)
    expect(onChange.mock.calls[0]?.[0]).toBe(true)
  })
})
