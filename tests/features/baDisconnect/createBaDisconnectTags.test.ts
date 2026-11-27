import { describe, expect, it } from 'vitest'
import type { FuxaConfig } from '../../../src/domain/config/types'
import type { RandomValuesProvider } from '../../../src/domain/ids'
import { readBaDisconnectSettings } from '../../../src/domain/baDisconnect/settings'
import {
  collectUsedBaAddresses,
  createBaDisconnectTags,
  nextBaStationAddress,
} from '../../../src/features/baDisconnect/createBaDisconnectTags'

function incrementingRandom(firstByte: number): RandomValuesProvider {
  let byte = firstByte
  return {
    getRandomValues(bytes) {
      bytes.fill(byte++)
      return bytes
    },
  }
}

function makeConfig(): FuxaConfig {
  return {
    devices: {
      '0': { id: '0', name: 'FUXA', type: 'FuxaServer', tags: {} },
      ba: {
        id: 'ba',
        name: 'BA總線',
        type: 'ModbusTCP',
        property: { address: '127.0.0.1:502' },
        tags: {},
      },
    },
    hmi: { views: [] },
    extra: { fuxaSetting: { version: 2, icons: [{ name: '既有' }] } },
  } as unknown as FuxaConfig
}

describe('createBaDisconnectTags', () => {
  it('creates Bool coil tags and records the station list in extra.fuxaSetting', () => {
    const config = makeConfig()
    const result = createBaDisconnectTags(
      config,
      'ba',
      [
        { name: '站點1', address: 3001 },
        { name: ' 站點2 ', address: 3005 },
      ],
      incrementingRandom(1),
    )

    expect(result.created).toHaveLength(2)
    const tags = (result.config.devices.ba as { tags: Record<string, Record<string, unknown>> }).tags
    const byAddress = Object.values(tags).sort(
      (left, right) => Number(left.address) - Number(right.address),
    )
    expect(byAddress.map((tag) => tag.name)).toEqual(['站點1', '站點2'])
    expect(byAddress[0]).toMatchObject({
      type: 'Bool',
      memaddress: '000000',
      address: 3001,
      description: null,
    })

    const settings = readBaDisconnectSettings(result.config)
    expect(settings.deviceId).toBe('ba')
    expect(settings.stations.map((station) => station.name)).toEqual(['站點1', '站點2'])
    expect(settings.stations.map((station) => station.address)).toEqual([3001, 3005])
    expect(settings.stations.every(
      (station) => result.created.some((created) => created.tagId === station.tagId),
    )).toBe(true)

    const toolSettings = (result.config.extra as { fuxaSetting: Record<string, unknown> }).fuxaSetting
    expect(toolSettings.version).toBe(2)
    expect(toolSettings.icons).toEqual([{ name: '既有' }])
    expect((config.extra as { fuxaSetting: Record<string, unknown> }).fuxaSetting.baDisconnect)
      .toBeUndefined()
  })

  it('appends to existing stations of the same device', () => {
    const first = createBaDisconnectTags(
      makeConfig(),
      'ba',
      [{ name: '站點1', address: 3001 }],
      incrementingRandom(1),
    )
    const second = createBaDisconnectTags(
      first.config,
      'ba',
      [{ name: '站點2', address: 3002 }],
      incrementingRandom(20),
    )

    expect(second.created.map((station) => station.name)).toEqual(['站點2'])
    expect(readBaDisconnectSettings(second.config).stations.map((station) => station.name))
      .toEqual(['站點1', '站點2'])
  })

  it('rejects names that already exist anywhere in the project', () => {
    const config = makeConfig()
    const device = config.devices.ba as { tags: Record<string, unknown> }
    device.tags.existing = { id: 'existing', name: 'STATION 1', address: 10, memaddress: '000000' }

    expect(() => createBaDisconnectTags(
      config,
      'ba',
      [{ name: 'station 1', address: 3001 }],
      incrementingRandom(1),
    )).toThrow('已存在')
  })

  it('rejects duplicate addresses within the input and against existing coils', () => {
    expect(() => createBaDisconnectTags(
      makeConfig(),
      'ba',
      [{ name: '站點1', address: 3001 }, { name: '站點2', address: 3001 }],
      incrementingRandom(1),
    )).toThrow('已被 Coil Tag')

    const config = makeConfig()
    const device = config.devices.ba as { tags: Record<string, unknown> }
    device.tags.occupied = { id: 'occupied', name: '既有點', address: 3002, memaddress: '000000' }
    expect(() => createBaDisconnectTags(
      config,
      'ba',
      [{ name: '站點1', address: 3002 }],
      incrementingRandom(1),
    )).toThrow('既有點')
  })

  it('rejects a missing or non-ModbusTCP device', () => {
    expect(() => createBaDisconnectTags(
      makeConfig(),
      'missing',
      [{ name: '站點1', address: 3001 }],
      incrementingRandom(1),
    )).toThrow('ModbusTCP')
    expect(() => createBaDisconnectTags(
      makeConfig(),
      '0',
      [{ name: '站點1', address: 3001 }],
      incrementingRandom(1),
    )).toThrow('ModbusTCP')
  })
})

describe('BA address helpers', () => {
  it('skips addresses already used by rows or by device coils', () => {
    const config = makeConfig()
    const device = config.devices.ba as { tags: Record<string, unknown> }
    device.tags.occupied = { name: '既有點', address: 3001, memaddress: '000000' }

    const used = collectUsedBaAddresses(config, 'ba', [3002, null])
    expect(nextBaStationAddress(used)).toBe(3003)
    expect(nextBaStationAddress(new Set())).toBe(3001)
  })
})
