import type { FuxaConfig } from '../config/types'
import { isRecord } from '../shared/isRecord'

/** Tag 名稱比對用的正規化：去空白並轉小寫；非字串視為空字串。 */
export function normalizeTagName(name: unknown): string {
  return typeof name === 'string' ? name.trim().toLocaleLowerCase() : ''
}

/** 收集所有設備底下已使用的正規化 Tag 名稱。 */
export function collectTagNames(config: FuxaConfig): Set<string> {
  const names = new Set<string>()
  for (const device of Object.values(config.devices)) {
    if (!isRecord(device) || !isRecord(device.tags)) continue
    for (const tag of Object.values(device.tags)) {
      if (!isRecord(tag) || typeof tag.name !== 'string') continue
      names.add(normalizeTagName(tag.name))
    }
  }
  return names
}
