import { describe, expect, it } from 'vitest'
import { selectionState, toggleIds } from '../../../src/domain/tags/selection'

describe('toggleIds', () => {
  it('adds and removes ids immutably', () => {
    const initial = new Set(['a'])
    const added = toggleIds(initial, ['b', 'c'], true)
    const removed = toggleIds(added, ['a', 'c'], false)

    expect([...initial]).toEqual(['a'])
    expect([...added]).toEqual(['a', 'b', 'c'])
    expect([...removed]).toEqual(['b'])
  })
})

describe('selectionState', () => {
  it('reports checked when every visible id is selected', () => {
    expect(selectionState(['a', 'b'], new Set(['b', 'a', 'c']))).toEqual({
      checked: true,
      indeterminate: false,
      disabled: false,
    })
  })

  it('reports indeterminate when only some visible ids are selected', () => {
    expect(selectionState(['a', 'b'], new Set(['a']))).toEqual({
      checked: false,
      indeterminate: true,
      disabled: false,
    })
  })

  it('is disabled and unchecked when there is no visible id', () => {
    expect(selectionState([], new Set(['a']))).toEqual({
      checked: false,
      indeterminate: false,
      disabled: true,
    })
  })
})
