import type { FuxaConfig } from '../config/types'
import { isRecord } from '../shared/isRecord'
import type { TagBatchSpec } from './batch'

export interface TagBatchValidation {
  duplicateNameRows: Set<number>
  invalidNameRows: Set<number>
  duplicateAddressRows: Set<number>
}

function collectProjectTagNames(config: FuxaConfig | null): Set<string> {
  const names = new Set<string>()
  if (!config) return names
  for (const candidate of Object.values(config.devices)) {
    if (!isRecord(candidate) || !isRecord(candidate.tags)) continue
    for (const tag of Object.values(candidate.tags)) {
      if (!isRecord(tag)) continue
      const name = typeof tag.name === 'string' ? tag.name.trim().toLocaleLowerCase() : ''
      if (name) names.add(name)
    }
  }
  return names
}

function collectExistingAddresses(config: FuxaConfig | null, deviceId: string): Set<string> {
  if (!config) return new Set()
  const device = config.devices[deviceId]
  if (!isRecord(device) || !isRecord(device.tags)) return new Set()
  return new Set(
    Object.values(device.tags)
      .filter(isRecord)
      .map((tag) => `${String(tag.memaddress || '')}_${String(tag.address ?? '')}`),
  )
}

export function validateTagBatch(
  config: FuxaConfig | null,
  deviceId: string,
  specs: readonly TagBatchSpec[],
): TagBatchValidation {
  const duplicateNameRows = new Set<number>()
  const invalidNameRows = new Set<number>()
  const duplicateAddressRows = new Set<number>()

  const names = collectProjectTagNames(config)
  const addresses = collectExistingAddresses(config, deviceId)
  specs.forEach((spec, index) => {
    const trimmedName = spec.name.trim()
    if (!trimmedName || trimmedName.length > 120) invalidNameRows.add(index)
    const name = trimmedName.toLocaleLowerCase()
    if (name) {
      if (names.has(name)) duplicateNameRows.add(index)
      names.add(name)
    }
    const address = `${spec.memaddress}_${spec.address}`
    if (addresses.has(address)) duplicateAddressRows.add(index)
    addresses.add(address)
  })

  return { duplicateNameRows, invalidNameRows, duplicateAddressRows }
}
