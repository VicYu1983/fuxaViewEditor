// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
  MoveTargetDialog,
  type MoveTargetDialogProps,
} from '../../../src/ui/shared/MoveTargetDialog'

function renderDialog(overrides: Partial<MoveTargetDialogProps> = {}) {
  const onCancel = vi.fn()
  const onOk = vi.fn()
  const onTargetChange = vi.fn()
  const props: MoveTargetDialogProps = {
    open: true,
    title: '移動元件至 View',
    okText: '移動',
    okDisabled: false,
    onCancel,
    onOk,
    description: '請選擇目標 View。',
    targetAriaLabel: '目標 View',
    targetPlaceholder: '選擇 View',
    targetOptions: [{ value: 'view-b', label: 'View B' }],
    targetId: 'view-b',
    onTargetChange,
    note: '移動後可使用復原還原。',
    children: <span>子內容</span>,
    ...overrides,
  }
  const { rerender } = render(<MoveTargetDialog {...props} />)
  return { onCancel, onOk, onTargetChange, props, rerender }
}

describe('MoveTargetDialog', () => {
  it('renders description, children, note and target select', () => {
    const { onCancel, onOk } = renderDialog()

    expect(screen.getByText('移動元件至 View')).toBeTruthy()
    expect(screen.getByText('請選擇目標 View。')).toBeTruthy()
    expect(screen.getByText('子內容')).toBeTruthy()
    expect(screen.getByText('移動後可使用復原還原。')).toBeTruthy()
    expect(screen.getByRole('combobox', { name: '目標 View' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /移\s*動/ }))
    expect(onOk).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: /取\s*消/ }))
    expect(onCancel).toHaveBeenCalledTimes(1)

  })

  it('disables confirmation when okDisabled is true', () => {
    renderDialog({ okDisabled: true })

    const ok = screen.getByRole('button', { name: /移\s*動/ }) as HTMLButtonElement
    expect(ok.disabled).toBe(true)
  })

  it('shows the empty target text instead of a select when no options exist', () => {
    const { rerender, props } = renderDialog({
      targetOptions: [],
      targetId: '',
      targetEmptyText: '沒有其他可移動的目標。',
    })

    expect(screen.getByText('沒有其他可移動的目標。')).toBeTruthy()
    expect(screen.queryByRole('combobox', { name: '目標 View' })).toBeNull()

    rerender(<MoveTargetDialog {...props} targetOptions={[]} targetEmptyText="" />)
    expect(screen.getByRole('combobox', { name: '目標 View' })).toBeTruthy()
  })
})
