import { describe, expect, it } from 'vitest'
import { isRecord } from '../../../src/domain/shared/isRecord'

describe('isRecord', () => {
  it('accepts plain and class instances but rejects arrays and primitives', () => {
    expect(isRecord({})).toBe(true)
    expect(isRecord({ a: 1 })).toBe(true)
    expect(isRecord(new Date())).toBe(true)
    expect(isRecord([])).toBe(false)
    expect(isRecord(null)).toBe(false)
    expect(isRecord(undefined)).toBe(false)
    expect(isRecord('text')).toBe(false)
    expect(isRecord(1)).toBe(false)
  })
})
