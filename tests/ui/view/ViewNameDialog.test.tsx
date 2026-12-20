// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ViewNameDialog } from '../../../src/ui/view/ViewNameDialog'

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

describe('ViewNameDialog', () => {
  afterEach(() => {
    cleanup()
  })

  it('shows the current view name when opened in rename mode', () => {
    render(
      <ViewNameDialog
        mode="rename"
        initialName="舊名稱"
        validateName={vi.fn()}
        onSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    )
    expect(screen.getByText('修改 View 名稱')).toBeTruthy()
    expect((screen.getByLabelText('View 名稱') as HTMLInputElement).value).toBe('舊名稱')
  })

  it('starts empty in create mode and submits the entered name', async () => {
    const onSubmit = vi.fn()
    render(
      <ViewNameDialog
        mode="create"
        initialName=""
        validateName={vi.fn()}
        onSubmit={onSubmit}
        onCancel={vi.fn()}
      />,
    )
    const input = screen.getByLabelText('View 名稱') as HTMLInputElement
    expect(input.value).toBe('')
    fireEvent.change(input, { target: { value: '新 View' } })
    fireEvent.click(screen.getByRole('button', { name: /建立 View/ }))
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({ name: '新 View' })
    })
  })
})
