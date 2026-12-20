// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DeviceTagMoveDialog } from '../../../src/ui/device/DeviceTagMoveDialog'
import { BatchMoveDialog } from '../../../src/ui/view/BatchMoveDialog'
import { ComponentMoveDialog } from '../../../src/ui/view/ComponentMoveDialog'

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

describe('move dialogs', () => {
  afterEach(() => {
    cleanup()
  })

  it('disables batch move until an item and target are selected', () => {
    const onToggleItem = vi.fn()
    const onOk = vi.fn()
    const props = {
      open: true,
      items: [{ key: 'c1', label: '元件 A' }],
      targetOptions: [{ value: 'view-b', label: 'View B' }],
      onToggleItem,
      onTargetChange: vi.fn(),
      onCancel: vi.fn(),
      onOk,
    }
    const { rerender } = render(
      <BatchMoveDialog {...props} selectedKeys={new Set()} targetId="" />,
    )
    const ok = screen.getByRole('button', { name: '移動 0 個' }) as HTMLButtonElement
    expect(ok.disabled).toBe(true)
    expect(screen.getByText('批次移動元件')).toBeTruthy()
    fireEvent.click(screen.getByRole('checkbox', { name: '元件 A' }))
    expect(onToggleItem).toHaveBeenCalledWith('c1', true)

    rerender(
      <BatchMoveDialog {...props} selectedKeys={new Set(['c1'])} targetId="view-b" />,
    )
    const enabledOk = screen.getByRole('button', { name: '移動 1 個' }) as HTMLButtonElement
    expect(enabledOk.disabled).toBe(false)
    fireEvent.click(enabledOk)
    expect(onOk).toHaveBeenCalledTimes(1)
  })

  it('disables component move without a target view', () => {
    const onOk = vi.fn()
    const props = {
      open: true,
      targetOptions: [{ value: 'view-b', label: 'View B' }],
      onTargetChange: vi.fn(),
      onCancel: vi.fn(),
      onOk,
    }
    const { rerender } = render(<ComponentMoveDialog {...props} targetId="" />)
    expect(screen.getByText('移動元件至 View')).toBeTruthy()
    expect((screen.getByRole('button', { name: /移\s*動/ }) as HTMLButtonElement).disabled)
      .toBe(true)

    rerender(<ComponentMoveDialog {...props} targetId="view-b" />)
    const ok = screen.getByRole('button', { name: /移\s*動/ }) as HTMLButtonElement
    expect(ok.disabled).toBe(false)
    fireEvent.click(ok)
    expect(onOk).toHaveBeenCalledTimes(1)
  })

  it('shows an empty target message and confirms device tag moves', () => {
    const onConfirm = vi.fn()
    const props = {
      open: true,
      sourceName: 'PLC-A',
      tagCount: 2,
      targetId: '',
      onTargetChange: vi.fn(),
      onConfirm,
      onCancel: vi.fn(),
    }
    const { rerender } = render(<DeviceTagMoveDialog {...props} targets={[]} />)
    expect(screen.getByText('批次移動 Tag')).toBeTruthy()
    expect(screen.getByText('將 2 個 Tag 從「PLC-A」移動到：')).toBeTruthy()
    expect(screen.getByText('沒有其他可用的 ModbusTCP 設備。')).toBeTruthy()
    expect((screen.getByRole('button', { name: /移\s*動/ }) as HTMLButtonElement).disabled)
      .toBe(true)

    rerender(
      <DeviceTagMoveDialog
        {...props}
        targetId="dev-2"
        targets={[{ id: 'dev-2', name: 'PLC-B' }]}
      />,
    )
    expect(screen.getByLabelText('目標設備')).toBeTruthy()
    expect(screen.getByText('Tag ID 會保留；若名稱與現有 Tag 重複，會自動加上 _1、_2。'))
      .toBeTruthy()
    const ok = screen.getByRole('button', { name: /移\s*動/ }) as HTMLButtonElement
    expect(ok.disabled).toBe(false)
    fireEvent.click(ok)
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })
})
