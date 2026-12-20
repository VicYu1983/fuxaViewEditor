import { describe, expect, it } from 'vitest'
import type { FuxaConfig } from '../../../src/domain/config/types'
import { findTagEntry } from '../../../src/domain/tags/findTagEntry'
import { isBooleanTag, isBooleanTagType } from '../../../src/domain/tags/index'
import { collectTagNames, normalizeTagName } from '../../../src/domain/tags/tagNames'

describe('normalizeTagName', () => {
  it('trims and lowercases string names', () => {
    expect(normalizeTagName('  Pump_A ')).toBe('pump_a')
  })

  it('treats non-strings as empty', () => {
    expect(normalizeTagName(undefined)).toBe('')
    expect(normalizeTagName(123)).toBe('')
  })
})

describe('collectTagNames', () => {
  it('collects normalized names from every device and skips malformed values', () => {
    const config = {
      devices: {
        '1': {
          tags: {
            a: { name: ' Pump_1 ' },
            b: { name: 99 },
            c: null,
          },
        },
        '2': { tags: { d: { name: 'FAN' } } },
        '3': null,
        '4': { tags: 'broken' },
      },
    } as unknown as FuxaConfig
    expect(collectTagNames(config)).toEqual(new Set(['pump_1', 'fan']))
  })
})

describe('findTagEntry', () => {
  it('finds a tag by key or by nested id', () => {
    const tags = { k1: { id: 'tag-1', name: 'A' } }
    expect(findTagEntry(tags, 'k1')).toEqual(['k1', tags.k1])
    expect(findTagEntry(tags, 'tag-1')).toEqual(['k1', tags.k1])
  })

  it('ignores non-record values', () => {
    expect(findTagEntry({ k1: 'broken' }, 'k1')).toBeUndefined()
  })
})

describe('isBooleanTag', () => {
  it('recognizes boolean type names case-insensitively', () => {
    expect(isBooleanTagType('Bool')).toBe(true)
    expect(isBooleanTag({ type: 'BOOLEAN' })).toBe(true)
  })

  it('rejects missing or other types', () => {
    expect(isBooleanTag(null)).toBe(false)
    expect(isBooleanTag({ type: 'number' })).toBe(false)
  })
})
