import { isRecord } from '../shared/isRecord'

export type TagAlarmLevel = 'highhigh' | 'high' | 'low' | 'info'

export const TAG_ALARM_LEVELS: readonly TagAlarmLevel[] = ['highhigh', 'high', 'low', 'info']

/** 取得告警項目對應的 Tag ID（property.variableId）；格式不符時回傳 undefined。 */
export function alarmTagId(alarm: unknown): string | undefined {
  if (!isRecord(alarm) || !isRecord(alarm.property)) return undefined
  const variableId = alarm.property.variableId
  return typeof variableId === 'string' ? variableId : undefined
}
