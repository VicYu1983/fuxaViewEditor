// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
  IconAddForm,
  type IconAddDraft,
} from '../../../src/ui/icons/IconAddForm'

function fileInputs(): HTMLInputElement[] {
  return Array.from(document.querySelectorAll('input[type="file"]'))
}

describe('IconAddForm', () => {
  it('switches between single, pair and multi-state inputs', () => {
    render(<IconAddForm canEdit onAddIcon={vi.fn(async () => false)} />)

    expect(screen.getByText('請先輸入圖示名稱，才能新增至圖示庫。')).toBeTruthy()
    expect(fileInputs()).toHaveLength(1)

    fireEvent.click(screen.getByRole('radio', { name: '正常／告警圖示組' }))
    expect(fileInputs()).toHaveLength(2)

    fireEvent.click(screen.getByRole('radio', { name: '多狀態圖示組' }))
    expect(fileInputs()).toHaveLength(2)
    expect(screen.getByLabelText('狀態 1 名稱')).toBeTruthy()
    expect(screen.getByText('狀態依列表順序設定優先權，第一項優先權最高；最多 8 項。')).toBeTruthy()
  })

  it('adds a pair icon draft and clears the form after success', async () => {
    const onAddIcon = vi.fn<(draft: IconAddDraft) => Promise<boolean>>()
      .mockResolvedValueOnce(true)
    render(<IconAddForm canEdit onAddIcon={onAddIcon} />)

    fireEvent.change(screen.getByLabelText('圖示名稱（必填）'), { target: { value: 'valve' } })
    fireEvent.click(screen.getByRole('radio', { name: '正常／告警圖示組' }))
    const inputs = fileInputs()
    const normal = new File(['n'], 'normal.png', { type: 'image/png' })
    const alarm = new File(['a'], 'alarm.png', { type: 'image/png' })
    fireEvent.change(inputs[0]!, { target: { files: [normal] } })
    fireEvent.change(inputs[1]!, { target: { files: [alarm] } })

    const addButton = screen.getByRole('button', { name: '新增至圖示庫' }) as HTMLButtonElement
    expect(addButton.disabled).toBe(false)
    fireEvent.click(addButton)

    await waitFor(() => expect(onAddIcon).toHaveBeenCalledTimes(1))
    expect(onAddIcon.mock.calls[0]?.[0]).toMatchObject({
      name: 'valve',
      type: 'pair',
      normalFile: normal,
      alarmFile: alarm,
      singleFile: null,
    })
    await waitFor(() => {
      expect((screen.getByLabelText('圖示名稱（必填）') as HTMLInputElement).value).toBe('')
    })
    expect((screen.getByRole('button', { name: '新增至圖示庫' }) as HTMLButtonElement).disabled)
      .toBe(true)
  })

  it('keeps the draft when adding is rejected or throws', async () => {
    const onAddIcon = vi.fn<(draft: IconAddDraft) => Promise<boolean>>()
      .mockResolvedValueOnce(false)
      .mockRejectedValueOnce(new Error('boom'))
    render(<IconAddForm canEdit onAddIcon={onAddIcon} />)

    const nameInput = screen.getByLabelText('圖示名稱（必填）') as HTMLInputElement
    fireEvent.change(nameInput, { target: { value: 'pump' } })
    fireEvent.change(fileInputs()[0]!, {
      target: { files: [new File(['p'], 'pump.png', { type: 'image/png' })] },
    })
    const addButton = screen.getByRole('button', { name: '新增至圖示庫' })

    fireEvent.click(addButton)
    await waitFor(() => expect(onAddIcon).toHaveBeenCalledTimes(1))
    expect(nameInput.value).toBe('pump')

    fireEvent.click(addButton)
    await waitFor(() => expect(onAddIcon).toHaveBeenCalledTimes(2))
    expect(nameInput.value).toBe('pump')
  })

  it('reorders, adds and removes multi-state drafts', () => {
    render(<IconAddForm canEdit onAddIcon={vi.fn(async () => false)} />)
    fireEvent.click(screen.getByRole('radio', { name: '多狀態圖示組' }))

    fireEvent.click(screen.getByRole('button', { name: '新增狀態' }))
    expect(screen.getByLabelText('狀態 2 名稱')).toBeTruthy()
    expect((screen.getByRole('button', { name: '狀態 2 下移' }) as HTMLButtonElement).disabled)
      .toBe(true)
    expect((screen.getByRole('button', { name: '狀態 1 上移' }) as HTMLButtonElement).disabled)
      .toBe(true)

    fireEvent.change(screen.getByLabelText('狀態 1 名稱'), { target: { value: '運轉' } })
    fireEvent.change(screen.getByLabelText('狀態 2 名稱'), { target: { value: '停止' } })
    fireEvent.click(screen.getByRole('button', { name: '狀態 2 上移' }))
    expect((screen.getByLabelText('狀態 1 名稱') as HTMLInputElement).value).toBe('停止')
    expect((screen.getByLabelText('狀態 2 名稱') as HTMLInputElement).value).toBe('運轉')

    const removeButtons = screen.getAllByRole('button', { name: /移\s*除/ })
    fireEvent.click(removeButtons[0]!)
    expect(screen.getAllByLabelText(/狀態 \d+ 名稱/)).toHaveLength(1)
    expect((screen.getAllByRole('button', { name: /移\s*除/ })[0] as HTMLButtonElement).disabled)
      .toBe(true)
  })

  it('prevents adding more than the maximum number of states', () => {
    render(<IconAddForm canEdit onAddIcon={vi.fn(async () => false)} />)
    fireEvent.click(screen.getByRole('radio', { name: '多狀態圖示組' }))

    for (let index = 1; index < 8; index += 1) {
      fireEvent.click(screen.getByRole('button', { name: '新增狀態' }))
    }
    expect((screen.getByRole('button', { name: '新增狀態' }) as HTMLButtonElement).disabled)
      .toBe(true)
    expect(screen.getAllByLabelText(/狀態 \d+ 名稱/)).toHaveLength(8)
  })
})
