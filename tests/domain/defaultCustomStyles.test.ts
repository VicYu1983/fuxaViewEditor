import { describe, expect, it } from 'vitest'
import { createEmptyFuxaConfig } from '../../src/domain/config/createEmptyFuxaConfig'
import {
  DEFAULT_CUSTOM_STYLES,
  hasCustomStyles,
  seedDefaultCustomStylesIfEmpty,
} from '../../src/domain/config/defaultCustomStyles'

describe('default custom styles', () => {
  it('uses the saved custom CSS as the default for empty projects', () => {
    const config = createEmptyFuxaConfig()
    const layout = config.hmi.layout as Record<string, unknown>

    expect(layout.customStyles).toBe(DEFAULT_CUSTOM_STYLES)
    expect(DEFAULT_CUSTOM_STYLES).toContain('[data-name="site_name"]')
    expect(DEFAULT_CUSTOM_STYLES).toContain('@keyframes monitor-breathe')
  })

  it('fills blank custom styles and reports the change', () => {
    const config = createEmptyFuxaConfig()
    const layout = config.hmi.layout as Record<string, unknown>
    layout.customStyles = '  \n '

    expect(hasCustomStyles(config)).toBe(false)
    expect(seedDefaultCustomStylesIfEmpty(config)).toBe(true)
    expect(layout.customStyles).toBe(DEFAULT_CUSTOM_STYLES)
  })

  it('keeps existing custom styles untouched', () => {
    const config = createEmptyFuxaConfig()
    const layout = config.hmi.layout as Record<string, unknown>
    layout.customStyles = '#container { color: red; }'

    expect(hasCustomStyles(config)).toBe(true)
    expect(seedDefaultCustomStylesIfEmpty(config)).toBe(false)
    expect(layout.customStyles).toBe('#container { color: red; }')
  })

  it('leaves configurations without a layout untouched', () => {
    const config = { devices: {}, hmi: { views: [] } }

    expect(hasCustomStyles(config)).toBe(false)
    expect(seedDefaultCustomStylesIfEmpty(config)).toBe(false)
    expect(config.hmi).not.toHaveProperty('layout')
  })
})
