// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FloorInput } from '../../../src/ui/shared/FloorInput'
import { NumberField } from '../../../src/ui/shared/NumberField'
import { SelectAllCheckbox } from '../../../src/ui/shared/SelectAllCheckbox'
import { TagSearchInput } from '../../../src/ui/shared/TagSearchInput'
import { runEdit } from '../../../src/ui/shared/runEdit'

describe('shared UI controls', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders a select-all checkbox from selection state', () => {
    const onChange = vi.fn()
    render(
      <SelectAllCheckbox
        state={{ checked: true, indeterminate: false, disabled: false }}
        onChange={onChange}
      >
        全選可見 Tag
      </SelectAllCheckbox>,
    )
    const checkbox = screen.getByRole('checkbox', { name: '全選可見 Tag' }) as HTMLInputElement
    expect(checkbox.checked).toBe(true)
    fireEvent.click(checkbox)
    expect(onChange).toHaveBeenCalledWith(false)
  })

  it('keeps the indeterminate and disabled states on the select-all checkbox', () => {
    const onChange = vi.fn()
    render(
      <SelectAllCheckbox
        state={{ checked: false, indeterminate: true, disabled: true }}
        onChange={onChange}
      >
        全選
      </SelectAllCheckbox>,
    )
    const checkbox = screen.getByRole('checkbox', { name: '全選' }) as HTMLInputElement
    expect(checkbox.disabled).toBe(true)
    fireEvent.click(checkbox)
    expect(onChange).not.toHaveBeenCalled()
  })

  it('forwards tag search input changes', () => {
    const onChange = vi.fn()
    render(
      <TagSearchInput
        ariaLabel="搜尋 Tag"
        placeholder="搜尋"
        value=""
        onChange={onChange}
      />,
    )
    fireEvent.change(screen.getByLabelText('搜尋 Tag'), { target: { value: 'pump' } })
    expect(onChange).toHaveBeenCalledWith('pump')
  })

  it('reports numeric changes from NumberField', () => {
    const onChange = vi.fn()
    render(
      <NumberField
        label="每列元件數"
        min={1}
        max={24}
        value={10}
        onChange={onChange}
      />,
    )
    const input = screen.getByLabelText('每列元件數') as HTMLInputElement
    expect(input.value).toBe('10')
    fireEvent.change(input, { target: { value: '12' } })
    expect(onChange).toHaveBeenCalledWith(12)
  })

  it('normalizes floor values on blur and reports only effective edits', () => {
    const onCommit = vi.fn()
    const { rerender } = render(
      <FloorInput ariaLabel="Fan3 的群組" value="" onCommit={onCommit} />,
    )
    const input = screen.getByLabelText('Fan3 的群組') as HTMLInputElement
    fireEvent.change(input, { target: { value: ' 3f ' } })
    fireEvent.blur(input)
    expect(onCommit).toHaveBeenCalledWith('3F')
    expect(input.value).toBe('3F')

    onCommit.mockClear()
    rerender(<FloorInput ariaLabel="Fan3 的群組" value="1F" onCommit={onCommit} />)
    expect(input.value).toBe('1F')
    fireEvent.change(input, { target: { value: ' 1F ' } })
    fireEvent.blur(input)
    expect(onCommit).not.toHaveBeenCalled()
    expect(input.value).toBe('1F')
  })

  it('runs edit work and forwards error details through runEdit', () => {
    const edit = vi.fn()
    const onError = vi.fn()
    runEdit(edit, onError)
    expect(edit).toHaveBeenCalledTimes(1)
    expect(onError).not.toHaveBeenCalled()

    runEdit(() => {
      throw new Error('bad config')
    }, onError)
    expect(onError).toHaveBeenCalledWith('bad config')
  })
})
