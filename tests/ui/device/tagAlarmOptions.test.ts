import { describe, expect, it } from 'vitest'
import {
  DEFAULT_ALARM_TEXT,
  TAG_ALARM_LEVEL_LABELS,
  TAG_ALARM_LEVEL_OPTIONS,
} from '../../../src/ui/device/tagAlarmOptions'

describe('tagAlarmOptions', () => {
  it('keeps the default alarm text and ordered level options', () => {
    expect(DEFAULT_ALARM_TEXT).toBe('設備異常告警')
    expect(TAG_ALARM_LEVEL_OPTIONS).toEqual([
      { value: 'highhigh', label: '高高 (High-High)' },
      { value: 'high', label: '高 (High)' },
      { value: 'low', label: '低 (Low)' },
      { value: 'info', label: '資訊 (Info)' },
    ])
  })

  it('maps every level to its short label', () => {
    expect(TAG_ALARM_LEVEL_LABELS).toEqual({
      highhigh: '高高',
      high: '高',
      low: '低',
      info: '資訊',
    })
    expect(TAG_ALARM_LEVEL_OPTIONS.map((option) => option.value)).toEqual(
      Object.keys(TAG_ALARM_LEVEL_LABELS),
    )
  })
})
