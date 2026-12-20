import { describe, expect, it } from 'vitest'
import { matchesTagQuery } from '../../../src/domain/tags/search'

describe('matchesTagQuery', () => {
  it('matches case-insensitively across joined fields', () => {
    expect(matchesTagQuery(['DevA', 'PumpRun', 'Bool'], 'pumprun')).toBe(true)
    expect(matchesTagQuery(['DevA', 'PumpRun', 'Bool'], 'deva pumprun')).toBe(true)
  })

  it('trims the query and treats an empty query as matching everything', () => {
    expect(matchesTagQuery(['Tag'], '  tag  ')).toBe(true)
    expect(matchesTagQuery(['Tag'], '   ')).toBe(true)
    expect(matchesTagQuery(['Tag'], '')).toBe(true)
  })

  it('returns false when no field contains the query', () => {
    expect(matchesTagQuery(['DevA', 'PumpRun'], 'valve')).toBe(false)
  })
})
