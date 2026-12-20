// @vitest-environment jsdom
import { useState } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { MultiStateIconSet } from '../../../src/domain/icons/iconLibrary'
import { MultiStateIconDialog } from '../../../src/ui/icons/MultiStateIconDialog'
import type { MultiStateIconDraft } from '../../../src/ui/icons/IconLibraryDialog'

const asset = {
  id: 'asset-normal',
  mimeType: 'image/png' as const,
  dataUrl: 'data:image/png;base64,AAAA',
}

function makeIcon(stateCount = 2): MultiStateIconSet {
  return {
    id: 'set-1',
    name: '水泵狀態',
    type: 'multi-state',
    normal: asset,
    states: Array.from({ length: stateCount }, (_, index) => ({
      key: `state-${index + 1}`,
      name: `狀態${index + 1}`,
      asset: { ...asset, id: `asset-${index + 1}` },
    })),
  }
}

function StatefulDialog({
  icon,
  onAddState = vi.fn(async () => {}),
}: {
  icon: MultiStateIconSet | undefined
  onAddState?: (iconSetId: string) => void | Promise<void>
}) {
  const [addDrafts, setAddDrafts] = useState<Record<string, MultiStateIconDraft>>({})
  return (
    <MultiStateIconDialog
      icon={icon}
      addDrafts={addDrafts}
      setAddDrafts={setAddDrafts}
      onClose={vi.fn()}
      onMoveState={vi.fn()}
      onRemoveState={vi.fn()}
      onAddState={onAddState}
    />
  )
}

describe('MultiStateIconDialog', () => {
  it('lists states in priority order and wires reorder and removal', () => {
    const onMoveState = vi.fn()
    const onRemoveState = vi.fn()
    const icon = makeIcon()
    render(
      <MultiStateIconDialog
        icon={icon}
        addDrafts={{}}
        setAddDrafts={vi.fn()}
        onClose={vi.fn()}
        onMoveState={onMoveState}
        onRemoveState={onRemoveState}
        onAddState={vi.fn()}
      />,
    )

    expect(screen.getByText('修改多狀態圖示組：水泵狀態')).toBeTruthy()
    expect(screen.getByText('1. 狀態1')).toBeTruthy()
    expect(screen.getByText('2. 狀態2')).toBeTruthy()
    expect((screen.getByRole('button', { name: '狀態1 狀態上移' }) as HTMLButtonElement).disabled)
      .toBe(true)
    expect((screen.getByRole('button', { name: '狀態2 狀態下移' }) as HTMLButtonElement).disabled)
      .toBe(true)

    fireEvent.click(screen.getByRole('button', { name: '狀態1 狀態下移' }))
    expect(onMoveState).toHaveBeenCalledWith('set-1', 'state-1', 1)
    fireEvent.click(screen.getByRole('button', { name: '狀態2 狀態上移' }))
    expect(onMoveState).toHaveBeenCalledWith('set-1', 'state-2', -1)

    fireEvent.click(screen.getAllByRole('button', { name: /刪\s*除狀態/ })[0]!)
    expect(onRemoveState).toHaveBeenCalledWith('set-1', 'state-1')
  })

  it('keeps the add button disabled until a name and file are provided', async () => {
    const onAddState = vi.fn(async () => {})
    render(<StatefulDialog icon={makeIcon()} onAddState={onAddState} />)

    const addButton = screen.getByRole('button', { name: /新增狀態/ }) as HTMLButtonElement
    expect(addButton.disabled).toBe(true)

    const nameInput = screen.getByLabelText('水泵狀態 新增狀態名稱')
    fireEvent.change(nameInput, { target: { value: '離線' } })
    expect(addButton.disabled).toBe(true)

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    const file = new File(['png'], 'offline.png', { type: 'image/png' })
    Object.defineProperty(fileInput, 'files', { configurable: true, value: [file] })
    fireEvent.change(fileInput)
    expect(addButton.disabled).toBe(false)

    fireEvent.click(addButton)
    await waitFor(() => {
      expect(onAddState).toHaveBeenCalledWith('set-1')
    })
  })

  it('swallows rejected add callbacks', async () => {
    const onAddState = vi.fn(async () => {
      throw new Error('failed')
    })
    render(<StatefulDialog icon={makeIcon()} onAddState={onAddState} />)
    fireEvent.change(screen.getByLabelText('水泵狀態 新增狀態名稱'), {
      target: { value: '離線' },
    })
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    const file = new File(['png'], 'offline.png', { type: 'image/png' })
    Object.defineProperty(fileInput, 'files', { configurable: true, value: [file] })
    fireEvent.change(fileInput)
    fireEvent.click(screen.getByRole('button', { name: /新增狀態/ }))

    await waitFor(() => {
      expect(onAddState).toHaveBeenCalledWith('set-1')
    })
  })

  it('hides the add state form at the maximum state count', () => {
    render(
      <MultiStateIconDialog
        icon={makeIcon(8)}
        addDrafts={{}}
        setAddDrafts={vi.fn()}
        onClose={vi.fn()}
        onMoveState={vi.fn()}
        onRemoveState={vi.fn()}
        onAddState={vi.fn()}
      />,
    )

    expect(screen.queryByLabelText('水泵狀態 新增狀態名稱')).toBeNull()
    expect(screen.queryByRole('button', { name: /新增狀態/ })).toBeNull()
  })

  it('renders nothing when no icon is selected', () => {
    render(
      <MultiStateIconDialog
        icon={undefined}
        addDrafts={{}}
        setAddDrafts={vi.fn()}
        onClose={vi.fn()}
        onMoveState={vi.fn()}
        onRemoveState={vi.fn()}
        onAddState={vi.fn()}
      />,
    )

    expect(screen.queryByText(/修改多狀態圖示組/)).toBeNull()
  })
})
