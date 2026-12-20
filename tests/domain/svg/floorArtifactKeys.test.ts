import { describe, expect, it } from 'vitest'
import {
  FLOOR_LAYOUT_MARKER,
  FLOOR_LAYOUT_TRANSFORM,
  floorKey,
} from '../../../src/domain/svg/floorArtifactKeys'
import { itemName } from '../../../src/domain/svg/itemName'
import { PALETTES } from '../../../src/domain/svg/palette'

describe('floorArtifactKeys', () => {
  it('normalizes the floor before building the key', () => {
    expect(floorKey(' 4F ')).toBe(floorKey('4f'))
    expect(floorKey('')).toBe('floor:')
  })

  it('matches only translate transforms and exposes a stable marker', () => {
    expect(FLOOR_LAYOUT_TRANSFORM.test('translate(10 -20.5)')).toBe(true)
    expect(FLOOR_LAYOUT_TRANSFORM.test('scale(2)')).toBe(false)
    expect(FLOOR_LAYOUT_MARKER).toBe('floor-layout-v1')
  })
})

describe('itemName', () => {
  it('returns the string name of SVG item records', () => {
    expect(itemName({ name: 'fuxa_floor_section_frame' })).toBe('fuxa_floor_section_frame')
  })

  it('returns an empty string for non-records or non-string names', () => {
    expect(itemName(null)).toBe('')
    expect(itemName({ name: 42 })).toBe('')
  })
})

describe('PALETTES', () => {
  it('swaps normal and alarm colors', () => {
    expect(PALETTES.normal).toEqual(['#00ff07ff', '#f80000ff'])
    expect(PALETTES.alarm).toEqual(['#ff0000ff', '#00ff07ff'])
  })
})
