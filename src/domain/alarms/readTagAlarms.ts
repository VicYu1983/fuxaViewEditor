import { isRecord } from '../shared/isRecord'
import { TAG_ALARM_LEVELS, alarmTagId } from './levels'
import type { TagAlarmLevel } from './levels'

export interface TagAlarmSetting {
  level: TagAlarmLevel
  text: string
}

function getEnabledAlarmLevels(alarm: Record<string, unknown>) {
  return TAG_ALARM_LEVELS.flatMap((key) => {
    const level = alarm[key]
    return isRecord(level) && level.enabled === true ? [{ key, level }] : []
  })
}

export function readAlarmSettingsByTag(alarms: unknown): Map<string, TagAlarmSetting[]> {
  const settingsByTag = new Map<string, TagAlarmSetting[]>()
  if (!Array.isArray(alarms)) return settingsByTag

  for (const alarm of alarms) {
    const tagId = alarmTagId(alarm)
    if (!tagId || !isRecord(alarm)) continue
    const settings = getEnabledAlarmLevels(alarm).map(({ key, level }) => ({
      level: key,
      text: typeof level.text === 'string' ? level.text : '',
    }))
    if (settings.length) {
      settingsByTag.set(tagId, [...(settingsByTag.get(tagId) ?? []), ...settings])
    }
  }
  return settingsByTag
}

export function readClosedAlarmTagIds(alarms: unknown): Set<string> {
  const closedTagIds = new Set<string>()
  if (!Array.isArray(alarms)) return closedTagIds

  for (const alarm of alarms) {
    const tagId = alarmTagId(alarm)
    if (!tagId || !isRecord(alarm)) continue
    const hasClosedLevels = Array.isArray(alarm.closedLevels) && alarm.closedLevels.length > 0
    if (hasClosedLevels && !getEnabledAlarmLevels(alarm).length) {
      closedTagIds.add(tagId)
    }
  }
  return closedTagIds
}

export function readAlarmInversionByTag(alarms: unknown): Map<string, boolean> {
  const inversionByTag = new Map<string, boolean>()
  if (!Array.isArray(alarms)) return inversionByTag

  for (const alarm of alarms) {
    const tagId = alarmTagId(alarm)
    if (!tagId || !isRecord(alarm)) continue
    const activeLevels = getEnabledAlarmLevels(alarm).map(({ level }) => level)
    if (activeLevels.length) {
      inversionByTag.set(
        tagId,
        activeLevels.every((level) => level.min === 0 && level.max === 0),
      )
    }
  }
  return inversionByTag
}
