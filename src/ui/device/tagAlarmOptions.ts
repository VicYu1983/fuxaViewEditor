import type { TagAlarmLevel } from '../../domain/alarms/manageTagAlarms'

export const DEFAULT_ALARM_TEXT = '設備異常告警'

export const TAG_ALARM_LEVEL_OPTIONS: { value: TagAlarmLevel; label: string }[] = [
  { value: 'highhigh', label: '高高 (High-High)' },
  { value: 'high', label: '高 (High)' },
  { value: 'low', label: '低 (Low)' },
  { value: 'info', label: '資訊 (Info)' },
]

export const TAG_ALARM_LEVEL_LABELS: Record<TagAlarmLevel, string> = {
  highhigh: '高高',
  high: '高',
  low: '低',
  info: '資訊',
}
