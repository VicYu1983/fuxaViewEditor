import { describe, expect, it } from 'vitest'
import { createEmptyFuxaConfig } from '../../../src/domain/config/createEmptyFuxaConfig'
import { parseFuxaConfig } from '../../../src/domain/config/parseFuxaConfig'
import { parseUpdatedConfig } from '../../../src/app/lib/parseUpdatedConfig'

describe('parseUpdatedConfig', () => {
  it('reparses the updated raw config while keeping the source text metadata', () => {
    const source = parseFuxaConfig(`${JSON.stringify(createEmptyFuxaConfig())}\r\n`)
    const rawConfig = structuredClone(source.rawConfig)
    rawConfig.name = 'Updated'

    const result = parseUpdatedConfig(rawConfig, source)

    expect(result.rawConfig.name).toBe('Updated')
    expect(result.rawConfig).not.toBe(rawConfig)
    expect(result.originalText).toBe(source.originalText)
    expect(result.sourceFormat).toEqual(source.sourceFormat)
    expect(result.views).toEqual(source.views)
    expect(result.devices).toEqual(source.devices)
  })

  it('throws when the updated raw config is not serializable', () => {
    const source = parseFuxaConfig(JSON.stringify(createEmptyFuxaConfig()))
    const rawConfig = structuredClone(source.rawConfig) as unknown as Record<string, unknown>
    rawConfig.devices = { broken: BigInt(1) }

    expect(() => parseUpdatedConfig(
      rawConfig as unknown as typeof source.rawConfig,
      source,
    )).toThrow()
  })
})
