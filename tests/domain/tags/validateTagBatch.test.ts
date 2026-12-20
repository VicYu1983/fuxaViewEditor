import { describe, expect, it } from 'vitest'
import type { FuxaConfig } from '../../../src/domain/config/types'
import type { TagBatchSpec } from '../../../src/domain/tags/batch'
import { validateTagBatch } from '../../../src/domain/tags/validateTagBatch'

function spec(overrides: Partial<TagBatchSpec> = {}): TagBatchSpec {
  return {
    name: 'TagA',
    address: 1,
    type: 'Bool',
    memaddress: '000000',
    description: null,
    floor: '',
    ...overrides,
  }
}

function makeConfig(): FuxaConfig {
  return {
    devices: {
      '0': {
        tags: {
          existing: { name: 'Pump', memaddress: '000000', address: 1 },
          malformed: 'not-a-tag',
        },
      },
    },
    hmi: { views: [] },
  } as unknown as FuxaConfig
}

describe('validateTagBatch', () => {
  it('flags blank and overlong names', () => {
    const result = validateTagBatch(makeConfig(), '0', [
      spec({ name: '  ' }),
      spec({ name: 'x'.repeat(121) }),
      spec({ name: 'ok' }),
    ])
    expect([...result.invalidNameRows]).toEqual([0, 1])
  })

  it('flags project-wide and in-batch duplicate names case-insensitively', () => {
    const result = validateTagBatch(makeConfig(), '0', [
      spec({ name: ' pump ' }),
      spec({ name: 'Valve' }),
      spec({ name: 'VALVE' }),
    ])
    expect([...result.duplicateNameRows]).toEqual([0, 2])
  })

  it('flags duplicate addresses per memaddress against device tags and earlier rows', () => {
    const result = validateTagBatch(makeConfig(), '0', [
      spec({ name: 'A', memaddress: '000000', address: 1 }),
      spec({ name: 'B', memaddress: '400000', address: 1 }),
      spec({ name: 'C', memaddress: '400000', address: 1 }),
    ])
    expect([...result.duplicateAddressRows]).toEqual([0, 2])
  })

  it('returns empty sets without config or device', () => {
    const result = validateTagBatch(null, 'missing', [spec({ name: 'A' })])
    expect(result.invalidNameRows.size).toBe(0)
    expect(result.duplicateNameRows.size).toBe(0)
    expect(result.duplicateAddressRows.size).toBe(0)
  })
})
