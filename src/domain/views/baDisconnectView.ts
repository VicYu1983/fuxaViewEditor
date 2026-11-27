import { readBaDisconnectSettings } from '../baDisconnect/settings'
import type { FuxaConfig } from '../config/types'
import type { IconLibraryEntry, IconPair } from '../icons/iconLibrary'
import { isCoilTag, type IndexedTag } from '../tags/index'
import {
  AUTO_VIEW_ICON_ENTRY_PREFIX,
  autoViewDeviceKey,
  type AutoViewDevicePlan,
} from './autoViewComponentPlans'

export const BA_DISCONNECT_VIEW_NAME = 'BA模組狀態'
export const BA_DISCONNECT_ICON_NAME = '路由器'
export const BA_STATION_LABEL_SUFFIX = '-斷綫'
export const BA_STATION_FIRST_ADDRESS = 3001

const BA_STATION_NAME_PATTERN = /斷[綫線]/

function isBooleanTag(tag: IndexedTag): boolean {
  return ['bool', 'boolean'].includes(tag.type.toLocaleLowerCase())
}

function tagAddress(tag: IndexedTag): number {
  const address = Number(tag.record.address)
  return Number.isSafeInteger(address) ? address : Number.NaN
}

/** 名稱已含「斷綫／斷線」就沿用，否則補上統一後綴；自訂站名（如 站點1-B3F_SA-斷綫）不受影響。 */
export function baStationLabel(tagName: string): string {
  const name = tagName.trim()
  return BA_STATION_NAME_PATTERN.test(name) ? name : `${name}${BA_STATION_LABEL_SUFFIX}`
}

export function findBaDisconnectIcon(
  icons: readonly IconLibraryEntry[],
): IconPair | undefined {
  return icons.find((icon): icon is IconPair => (
    icon.type === 'pair' && icon.name.trim() === BA_DISCONNECT_ICON_NAME
  ))
}

/**
 * 取得要放入「BA模組狀態」的站點 Tag，依設定中的建立順序排列。
 * 沒有 baDisconnect 設定（或設定的 Tag 已不存在）時，退回偵測 Coil、Bool、位址 ≥3001 且名稱含「斷綫」的 Tag。
 */
export function resolveBaDisconnectStationTags(
  config: FuxaConfig,
  tags: readonly IndexedTag[],
): IndexedTag[] {
  const byId = new Map(tags.map((tag) => [tag.id, tag] as const))
  const settings = readBaDisconnectSettings(config)
  if (settings.stations.length > 0) {
    const resolved: IndexedTag[] = []
    const seen = new Set<string>()
    for (const station of settings.stations) {
      const tag = byId.get(station.tagId)
      if (!tag || seen.has(tag.id)) continue
      seen.add(tag.id)
      resolved.push(tag)
    }
    if (resolved.length > 0) return resolved
  }

  return tags
    .filter((tag) => (
      isCoilTag(tag)
      && isBooleanTag(tag)
      && tagAddress(tag) >= BA_STATION_FIRST_ADDRESS
      && BA_STATION_NAME_PATTERN.test(tag.name)
    ))
    .sort((left, right) => tagAddress(left) - tagAddress(right))
}

/** 每個站點一個 icon-pair 元件，true 顯示告警圖示。 */
export function buildBaDisconnectPlans(
  tags: readonly IndexedTag[],
  icon: IconPair,
): AutoViewDevicePlan[] {
  return tags.map((tag) => {
    const label = baStationLabel(tag.name)
    return {
      key: autoViewDeviceKey(BA_DISCONNECT_VIEW_NAME, label),
      viewKey: BA_DISCONNECT_VIEW_NAME,
      base: label,
      tags: [tag],
      autoIconId: icon.id,
      autoIconName: icon.name,
      overrideValue: `${AUTO_VIEW_ICON_ENTRY_PREFIX}${icon.id}`,
      iconId: icon.id,
      components: [{
        kind: 'pair',
        label,
        tagIds: [tag.id],
        tagNames: [tag.name],
        iconEntry: icon,
        normalIconId: icon.normal.id,
        alarmIconId: icon.alarm.id,
        warnings: [],
      }],
      warnings: [],
    }
  })
}
