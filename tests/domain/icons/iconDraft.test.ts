import { describe, expect, it } from 'vitest'
import { isIconDraftReady } from '../../../src/domain/icons/iconDraft'

const file = { name: 'icon.png' }

function draft(overrides: Partial<Parameters<typeof isIconDraftReady>[0]> = {}) {
  return {
    type: 'single',
    name: 'Pump',
    singleFile: file,
    normalFile: null,
    alarmFile: null,
    multiStateDrafts: [],
    ...overrides,
  }
}

describe('isIconDraftReady', () => {
  it('requires edit permission and a trimmed name', () => {
    expect(isIconDraftReady(draft(), false)).toBe(false)
    expect(isIconDraftReady(draft({ name: '  ' }), true)).toBe(false)
    expect(isIconDraftReady(draft(), true)).toBe(true)
  })

  it('requires files for each icon type', () => {
    expect(isIconDraftReady(draft({ singleFile: null }), true)).toBe(false)
    expect(isIconDraftReady(draft({ type: 'pair', normalFile: file }), true)).toBe(false)
    expect(isIconDraftReady(draft({ type: 'pair', normalFile: file, alarmFile: file }), true))
      .toBe(true)
    expect(isIconDraftReady(draft({
      type: 'multi-state',
      normalFile: null,
      multiStateDrafts: [{ name: 'Run', file }],
    }), true)).toBe(false)
  })

  it('requires named, unique states for multi-state icons', () => {
    const ready = draft({
      type: 'multi-state',
      normalFile: file,
      multiStateDrafts: [{ name: 'Run', file }, { name: 'Stop', file }],
    })
    expect(isIconDraftReady(ready, true)).toBe(true)
    expect(isIconDraftReady(draft({
      ...ready,
      multiStateDrafts: [{ name: 'Run', file }, { name: ' run ', file }],
    }), true)).toBe(false)
    expect(isIconDraftReady(draft({
      ...ready,
      multiStateDrafts: [{ name: 'Run', file }, { name: 'Stop', file: null }],
    }), true)).toBe(false)
  })
})
