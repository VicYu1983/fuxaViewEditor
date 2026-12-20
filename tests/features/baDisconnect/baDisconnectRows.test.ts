import { describe, expect, it } from 'vitest'
import { saveBaDisconnectSettings } from '../../../src/domain/baDisconnect/settings'
import type { FuxaConfig } from '../../../src/domain/config/types'
import type { ParsedFuxaConfig } from '../../../src/domain/config/types'
import {
  buildBaDisconnectDraftRow,
  buildInitialBaDisconnectRows,
  nextBaStationName,
  reconcileBaDisconnectRows,
} from '../../../src/features/baDisconnect/baDisconnectRows'

function makeParsed(): ParsedFuxaConfig {
  const config = {
    devices: {
      '0': { id: '0', name: 'FUXA', type: 'FuxaServer', tags: {} },
      ba: {
        id: 'ba',
        name: 'BA總線',
        type: 'ModbusTCP',
        tags: {
          t1: { name: '站點1', type: 'Bool', memaddress: '000000', address: 3001 },
        },
      },
    },
    hmi: { views: [] },
    extra: { fuxaSetting: { version: 2 } },
  } as unknown as FuxaConfig
  saveBaDisconnectSettings(config, {
    deviceId: 'ba',
    stations: [
      { name: '站點1', address: 3001, tagId: 't1' },
      { name: '站點2', address: 3005, tagId: 'missing' },
    ],
  })
  return { rawConfig: config } as unknown as ParsedFuxaConfig
}

describe('buildInitialBaDisconnectRows', () => {
  it('keeps stored stations and clears tag ids that no longer exist', () => {
    expect(buildInitialBaDisconnectRows(makeParsed())).toEqual([
      { key: 'stored-0', name: '站點1', address: 3001, tagId: 't1' },
      { key: 'stored-1', name: '站點2', address: 3005, tagId: '' },
    ])
    expect(buildInitialBaDisconnectRows(null)).toEqual([])
  })
})

describe('nextBaStationName', () => {
  it('skips names used by project tags and rows', () => {
    const parsed = makeParsed()
    expect(nextBaStationName(parsed, [])).toBe('站點2')
    expect(nextBaStationName(parsed, [
      { key: 'draft', name: '站點2', address: 3005, tagId: '' },
    ])).toBe('站點3')
  })
})

describe('buildBaDisconnectDraftRow', () => {
  it('derives the next free name and address', () => {
    const parsed = makeParsed()
    expect(buildBaDisconnectDraftRow({
      config: parsed,
      deviceId: 'ba',
      rows: [{ key: 'draft-0', name: '站點1', address: 3002, tagId: '' }],
      key: 'draft-1',
    })).toEqual({
      key: 'draft-1',
      name: '站點2',
      address: 3003,
      tagId: '',
    })
  })
})

describe('reconcileBaDisconnectRows', () => {
  it('marks only uncreated rows matched by trimmed name and address', () => {
    const rows = [
      { key: 'stored', name: '站點1', address: 3001, tagId: 'existing' },
      { key: 'draft-1', name: ' 站點2 ', address: 3005, tagId: '' },
      { key: 'draft-2', name: '站點3', address: 3006, tagId: '' },
    ]
    expect(reconcileBaDisconnectRows(rows, [
      { name: '站點2', address: 3005, tagId: 't2' },
    ])).toEqual([
      rows[0],
      { ...rows[1], name: '站點2', tagId: 't2' },
      rows[2],
    ])
  })
})
