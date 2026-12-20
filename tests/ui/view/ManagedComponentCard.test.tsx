// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { GeneratedComponent } from '../../../src/domain/svg/validateGeneratedView'
import { ManagedComponentCard } from '../../../src/ui/view/ManagedComponentCard'

type ManagedComponentCardProps = Parameters<typeof ManagedComponentCard>[0]

function makeComponent(key: string, label: string): GeneratedComponent {
  return {
    key,
    seq: 1,
    tagId: 't1',
    label,
    template: 'rect',
    shapeId: `shape-${key}`,
    labelId: `label-${key}`,
    managed: true,
  }
}

function makeProps(overrides: Partial<ManagedComponentCardProps> = {}): ManagedComponentCardProps {
  return {
    viewId: 'view-1',
    managedCount: 0,
    groups: [],
    tags: [],
    iconLibrary: [],
    batchAddDisabled: false,
    batchMoveDisabled: false,
    onOpenBatchAdd: vi.fn(),
    onOpenBatchMove: vi.fn(),
    onUpdateComponent: vi.fn(),
    onUpdateGraphic: vi.fn(),
    onUpdateMultiStateBinding: vi.fn(),
    onMoveComponent: vi.fn(),
    onOpenComponentMove: vi.fn(),
    onRemoveComponent: vi.fn(),
    ...overrides,
  }
}

describe('ManagedComponentCard', () => {
  it('shows an empty state and batch actions', () => {
    const props = makeProps()
    render(<ManagedComponentCard {...props} />)

    expect(screen.getByText('已管理元件')).toBeTruthy()
    expect(screen.getByText('0')).toBeTruthy()
    expect(screen.getByText('此 View 沒有可管理的元件。')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '批次加入 Tag' }))
    fireEvent.click(screen.getByRole('button', { name: '批次移動' }))
    expect(props.onOpenBatchAdd).toHaveBeenCalledTimes(1)
    expect(props.onOpenBatchMove).toHaveBeenCalledWith('view-1')
  })

  it('disables batch actions when requested', () => {
    render(<ManagedComponentCard {...makeProps({
      batchAddDisabled: true,
      batchMoveDisabled: true,
    })} />)

    expect((screen.getByRole('button', { name: '批次加入 Tag' }) as HTMLButtonElement).disabled)
      .toBe(true)
    expect((screen.getByRole('button', { name: '批次移動' }) as HTMLButtonElement).disabled)
      .toBe(true)
  })

  it('renders grouped components and only allows movement within a group', () => {
    const props = makeProps({
      managedCount: 3,
      groups: [
        {
          floor: '1F',
          title: '1F',
          items: [makeComponent('c1', 'Pump 1'), makeComponent('c2', 'Pump 2')],
        },
        {
          floor: '2F',
          title: '2F',
          items: [makeComponent('c3', 'Valve 3')],
        },
      ],
    })
    render(<ManagedComponentCard {...props} />)

    expect(screen.getByText('3')).toBeTruthy()
    expect(screen.getByText('1F')).toBeTruthy()
    expect(screen.getByText('2F')).toBeTruthy()
    expect(screen.getAllByLabelText('元件標籤')).toHaveLength(3)

    const upButtons = screen.getAllByRole('button', { name: /^上移 / }) as HTMLButtonElement[]
    const downButtons = screen.getAllByRole('button', { name: /^下移 / }) as HTMLButtonElement[]
    expect(upButtons.map((button) => button.disabled)).toEqual([true, false, true])
    expect(downButtons.map((button) => button.disabled)).toEqual([false, true, true])

    fireEvent.click(downButtons[0]!)
    expect(props.onMoveComponent).toHaveBeenCalledWith('view-1', 'c1', 1)
    fireEvent.click(upButtons[1]!)
    expect(props.onMoveComponent).toHaveBeenCalledWith('view-1', 'c2', -1)
  })
})
