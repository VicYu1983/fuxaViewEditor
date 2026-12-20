import { describe, expect, it } from 'vitest'
import { isFuxaConfig, validateFuxaConfig } from '../../src/domain/config/validateFuxaConfig'

describe('validateFuxaConfig', () => {
  it('accepts configs with devices and an hmi.views array', () => {
    const config = { devices: {}, hmi: { views: [] } }
    expect(isFuxaConfig(config)).toBe(true)
    expect(validateFuxaConfig(config)).toBe(config)
  })

  it.each([
    null,
    [],
    'config',
    {},
    { devices: {}, hmi: {} },
    { devices: [], hmi: { views: [] } },
    { devices: {}, hmi: { views: {} } },
  ])('rejects invalid config %j', (value) => {
    expect(isFuxaConfig(value)).toBe(false)
    expect(() => validateFuxaConfig(value))
      .toThrow('檔案不是可辨識的 FUXA 配置（需包含 devices 與 hmi.views）。')
  })
})
