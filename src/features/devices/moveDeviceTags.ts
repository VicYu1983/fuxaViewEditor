import type { FuxaConfig } from '../../domain/config/types'
import { isRecord } from '../../domain/shared/isRecord'
import { findTagEntry } from '../../domain/tags/findTagEntry'
import { collectTagNames, normalizeTagName } from '../../domain/tags/tagNames'

export interface MovedDeviceTagRename {
  tagId: string
  from: string
  to: string
}

export interface MoveDeviceTagsResult {
  config: FuxaConfig
  moved: number
  renamed: MovedDeviceTagRename[]
}

function getModbusDevice(config: FuxaConfig, deviceId: string): Record<string, unknown> {
  const device = config.devices[deviceId]
  if (!isRecord(device) || device.type !== 'ModbusTCP') {
    throw new Error('找不到所選的 ModbusTCP 設備。')
  }
  if (!isRecord(device.tags)) device.tags = {}
  return device
}

function getAddressKey(record: Record<string, unknown>): string {
  return `${String(record.memaddress ?? '')}:${String(record.address ?? '')}`
}

function collectAddressKeys(tags: Record<string, unknown>): Set<string> {
  const keys = new Set<string>()
  for (const tag of Object.values(tags)) {
    if (isRecord(tag)) keys.add(getAddressKey(tag))
  }
  return keys
}

export function moveModbusDeviceTags(
  source: FuxaConfig,
  sourceDeviceId: string,
  targetDeviceId: string,
  tagIds: readonly string[],
  // eslint-disable-next-line no-restricted-globals -- 預設時間來源，呼叫端可注入 now 覆寫
  now = Date.now,
): MoveDeviceTagsResult {
  if (sourceDeviceId === targetDeviceId) throw new Error('來源與目標設備不可相同。')
  const uniqueTagIds = [...new Set(tagIds)]
  if (!uniqueTagIds.length) throw new Error('請先選取要移動的 Tag。')

  const config = structuredClone(source)
  const sourceDevice = getModbusDevice(config, sourceDeviceId)
  const targetDevice = getModbusDevice(config, targetDeviceId)
  const sourceTags = sourceDevice.tags as Record<string, unknown>
  const targetTags = targetDevice.tags as Record<string, unknown>

  const moving: Array<{ tagId: string; record: Record<string, unknown> }> = []
  for (const tagId of uniqueTagIds) {
    const entry = findTagEntry(sourceTags, tagId)
    if (!entry) throw new Error('找不到要移動的 Tag。')
    delete sourceTags[entry[0]]
    moving.push({ tagId, record: entry[1] })
  }

  const usedAddresses = collectAddressKeys(targetTags)
  for (const { record } of moving) {
    const key = getAddressKey(record)
    if (usedAddresses.has(key)) {
      throw new Error(`目標設備已有相同位址的 Tag（記憶體位址 ${String(record.memaddress ?? '')}，位址 ${String(record.address ?? '')}），無法移動。`)
    }
    usedAddresses.add(key)
  }

  const usedNames = collectTagNames(config)
  const movedEntries = moving.map(({ tagId, record }) => {
    const from = typeof record.name === 'string' ? record.name : ''
    const to = resolveUniqueTagName(from, usedNames)
    usedNames.add(normalizeTagName(to))
    return {
      tagId,
      record: {
        ...record,
        ...(to === from ? {} : { name: to }),
        id: tagId,
        timestamp: now(),
      },
      renamed: to === from ? undefined : { tagId, from, to },
    }
  })
  for (const { tagId, record } of movedEntries) targetTags[tagId] = record
  const renamed = movedEntries.flatMap((entry) => (
    entry.renamed ? [entry.renamed] : []
  ))

  return { config, moved: moving.length, renamed }
}

function resolveUniqueTagName(base: string, usedNames: ReadonlySet<string>): string {
  if (!usedNames.has(normalizeTagName(base))) return base
  let index = 1
  while (usedNames.has(normalizeTagName(`${base}_${index}`))) index += 1
  return `${base}_${index}`
}
