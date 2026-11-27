import {
  readBaDisconnectSettings,
  saveBaDisconnectSettings,
  type BaDisconnectStation,
} from '../../domain/baDisconnect/settings'
import type { FuxaConfig } from '../../domain/config/types'
import { isRecord } from '../../domain/config/validateFuxaConfig'
import type { RandomValuesProvider } from '../../domain/ids'
import { batchCreateTags } from '../../domain/tags/batch'
import type { TagBatchSpec } from '../../domain/tags/batch'
import { buildTagIndex } from '../../domain/tags/index'

const COIL_MEMADDRESS = '000000'
const FIRST_STATION_ADDRESS = 3001

export interface BaDisconnectStationInput {
  name: string
  address: number | null
}

export interface CreateBaDisconnectTagsResult {
  config: FuxaConfig
  created: BaDisconnectStation[]
}

function normalizeName(name: unknown): string {
  return typeof name === 'string' ? name.trim().toLocaleLowerCase() : ''
}

export function createBaDisconnectTags(
  source: FuxaConfig,
  deviceId: string,
  inputs: readonly BaDisconnectStationInput[],
  cryptoProvider: RandomValuesProvider,
): CreateBaDisconnectTagsResult {
  const config = structuredClone(source)
  const device = config.devices[deviceId]
  if (!isRecord(device) || device.type !== 'ModbusTCP') {
    throw new Error('找不到可用的 ModbusTCP 設備。')
  }

  const usedNames = new Set<string>()
  for (const candidate of Object.values(config.devices)) {
    if (!isRecord(candidate) || !isRecord(candidate.tags)) continue
    for (const tag of Object.values(candidate.tags)) {
      if (!isRecord(tag)) continue
      const name = normalizeName(tag.name)
      if (name) usedNames.add(name)
    }
  }

  const usedCoilAddresses = new Map<number, string>()
  if (isRecord(device.tags)) {
    for (const tag of Object.values(device.tags)) {
      if (!isRecord(tag) || tag.memaddress !== COIL_MEMADDRESS) continue
      const address = Number(tag.address)
      if (Number.isSafeInteger(address)) {
        usedCoilAddresses.set(address, typeof tag.name === 'string' ? tag.name : String(address))
      }
    }
  }

  const specs: TagBatchSpec[] = []
  for (const input of inputs) {
    const name = typeof input.name === 'string' ? input.name.trim() : ''
    if (!name) throw new Error('站臺名稱不可空白。')
    const nameKey = normalizeName(name)
    if (usedNames.has(nameKey)) {
      throw new Error(`Tag 名稱「${name}」已存在，請修改名稱後再建立。`)
    }
    usedNames.add(nameKey)

    const address = input.address
    if (address === null || !Number.isSafeInteger(address) || address < 0 || address > 65535) {
      throw new Error(`站臺「${name}」的位址無效，需為 0–65535 的整數。`)
    }
    const occupant = usedCoilAddresses.get(address)
    if (occupant !== undefined) {
      throw new Error(`位址 ${address} 已被 Coil Tag「${occupant}」使用。`)
    }
    usedCoilAddresses.set(address, name)

    specs.push({
      name,
      address,
      type: 'Bool',
      memaddress: COIL_MEMADDRESS,
      description: null,
      floor: '',
    })
  }

  const usedTagIds = new Set(buildTagIndex(config).keys())
  const createdTags = batchCreateTags(device, specs, usedTagIds, cryptoProvider)
  const created: BaDisconnectStation[] = createdTags.map((tag) => ({
    name: tag.name,
    address: tag.address,
    tagId: tag.id,
  }))

  const current = readBaDisconnectSettings(config)
  const previous = current.deviceId === deviceId ? current.stations : []
  saveBaDisconnectSettings(config, { deviceId, stations: [...previous, ...created] })

  return { config, created }
}

/** 由列出的站臺與設備既有 Coil 找出最後一個使用的位址，供介面推算下一個 3001+ 位址。 */
export function collectUsedBaAddresses(
  config: FuxaConfig | null,
  deviceId: string,
  addresses: readonly (number | null)[],
): Set<number> {
  const used = new Set<number>()
  for (const address of addresses) {
    if (address !== null && Number.isSafeInteger(address)) used.add(address)
  }
  const device = config && isRecord(config.devices) ? config.devices[deviceId] : undefined
  if (isRecord(device) && isRecord(device.tags)) {
    for (const tag of Object.values(device.tags)) {
      if (!isRecord(tag) || tag.memaddress !== COIL_MEMADDRESS) continue
      const address = Number(tag.address)
      if (Number.isSafeInteger(address)) used.add(address)
    }
  }
  return used
}

export function nextBaStationAddress(used: ReadonlySet<number>): number {
  let address = FIRST_STATION_ADDRESS
  while (used.has(address)) address += 1
  return address
}
