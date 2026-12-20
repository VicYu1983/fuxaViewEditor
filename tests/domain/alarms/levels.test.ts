import { describe, expect, it } from 'vitest'
import { TAG_ALARM_LEVELS, alarmTagId } from '../../../src/domain/alarms/levels'

describe('alarmTagId', () => {
  it('returns variableId from well-formed alarm records', () => {
    expect(alarmTagId({ property: { variableId: 'tag-1' } })).toBe('tag-1')
  })

  it('returns undefined for malformed alarms', () => {
    expect(alarmTagId(null)).toBeUndefined()
    expect(alarmTagId({ property: 'broken' })).toBeUndefined()
    expect(alarmTagId({ property: { variableId: 5 } })).toBeUndefined()
  })
})

describe('TAG_ALARM_LEVELS', () => {
  it('keeps the expected key order', () => {
    expect(TAG_ALARM_LEVELS).toEqual(['highhigh', 'high', 'low', 'info'])
  })
})
