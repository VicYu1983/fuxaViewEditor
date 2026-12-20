import { describe, expect, it } from 'vitest'
import { isIntegerInRange } from '../../../src/domain/shared/validation'

describe('isIntegerInRange', () => {
  it('accepts inclusive integer bounds', () => {
    expect(isIntegerInRange(0, 0, 10)).toBe(true)
    expect(isIntegerInRange(10, 0, 10)).toBe(true)
    expect(isIntegerInRange('5', 0, 10)).toBe(true)
  })

  it('rejects out-of-range, fractional, and non-numeric values', () => {
    expect(isIntegerInRange(-1, 0, 10)).toBe(false)
    expect(isIntegerInRange(11, 0, 10)).toBe(false)
    expect(isIntegerInRange(1.5, 0, 10)).toBe(false)
    expect(isIntegerInRange('abc', 0, 10)).toBe(false)
    expect(isIntegerInRange(undefined, 0, 10)).toBe(false)
    expect(isIntegerInRange(Number.NaN, 0, 10)).toBe(false)
  })
})
