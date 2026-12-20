import type { BaDisconnectStation } from '../../domain/baDisconnect/settings'
import { readBaDisconnectSettings } from '../../domain/baDisconnect/settings'
import type { ParsedFuxaConfig } from '../../domain/config/types'
import { isRecord } from '../../domain/shared/isRecord'
import { buildTagIndex } from '../../domain/tags/index'
import {
  collectUsedBaAddresses,
  nextBaStationAddress,
} from './createBaDisconnectTags'

export interface BaDisconnectRow {
  key: string
  name: string
  address: number | null
  tagId: string
}

export function buildInitialBaDisconnectRows(
  config: ParsedFuxaConfig | null,
): BaDisconnectRow[] {
  if (!config) return []
  const settings = readBaDisconnectSettings(config.rawConfig)
  if (!settings.stations.length) return []
  const device = isRecord(config.rawConfig.devices)
    ? config.rawConfig.devices[settings.deviceId]
    : undefined
  const deviceTags = isRecord(device) && isRecord(device.tags) ? device.tags : {}
  return settings.stations.map((station, index) => ({
    key: `stored-${index}`,
    name: station.name,
    address: station.address,
    tagId: isRecord(deviceTags[station.tagId]) ? station.tagId : '',
  }))
}

export function nextBaStationName(
  config: ParsedFuxaConfig | null,
  rows: readonly BaDisconnectRow[],
): string {
  const usedNames = new Set<string>()
  if (config) {
    for (const tag of buildTagIndex(config.rawConfig).values()) {
      const name = tag.name.trim().toLocaleLowerCase()
      if (name) usedNames.add(name)
    }
  }
  for (const row of rows) {
    const name = row.name.trim().toLocaleLowerCase()
    if (name) usedNames.add(name)
  }
  let index = 1
  while (usedNames.has(`站點${index}`.toLocaleLowerCase())) index += 1
  return `站點${index}`
}

export function buildBaDisconnectDraftRow(options: {
  config: ParsedFuxaConfig | null
  deviceId: string
  rows: readonly BaDisconnectRow[]
  key: string
}): BaDisconnectRow {
  const usedAddresses = collectUsedBaAddresses(
    options.config?.rawConfig ?? null,
    options.deviceId,
    options.rows.map((row) => row.address),
  )
  return {
    key: options.key,
    name: nextBaStationName(options.config, options.rows),
    address: nextBaStationAddress(usedAddresses),
    tagId: '',
  }
}

export function reconcileBaDisconnectRows(
  rows: readonly BaDisconnectRow[],
  created: readonly BaDisconnectStation[],
): BaDisconnectRow[] {
  return rows.map((row) => {
    if (row.tagId) return row
    const match = created.find(
      (station) => station.name === row.name.trim() && station.address === row.address,
    )
    return match ? { ...row, name: match.name, tagId: match.tagId } : row
  })
}
