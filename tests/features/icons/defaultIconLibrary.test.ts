import { describe, expect, it } from 'vitest'
import type { FuxaConfig } from '../../../src/domain/config/types'
import { getIconLibrary } from '../../../src/domain/icons/iconLibrary'
import type { IconLibraryEntry } from '../../../src/domain/icons/iconLibrary'
import { seedDefaultIconLibraryIfEmpty } from '../../../src/features/icons/defaultIconLibrary'

const iconPair: IconLibraryEntry = {
  id: 'icon-set-default',
  name: '門',
  type: 'pair',
  normal: {
    id: 'icon-default-normal',
    mimeType: 'image/png',
    dataUrl: 'data:image/png;base64,iVBORw==',
  },
  alarm: {
    id: 'icon-default-alarm',
    mimeType: 'image/png',
    dataUrl: 'data:image/png;base64,iVBORw==',
  },
}

const otherSingleIcon: IconLibraryEntry = {
  id: 'icon-other',
  name: '其他',
  mimeType: 'image/png',
  dataUrl: 'data:image/png;base64,iVBORw==',
}

function createConfig(): FuxaConfig {
  return { devices: {}, hmi: { views: [] } }
}

describe('seedDefaultIconLibraryIfEmpty', () => {
  it('writes default icons to a new config when the project library is empty', () => {
    const config = createConfig()

    const result = seedDefaultIconLibraryIfEmpty(config, [iconPair])

    expect(result.changed).toBe(true)
    expect(getIconLibrary(result.config).map((icon) => icon.name)).toEqual(['門'])
    expect(getIconLibrary(config)).toEqual([])
  })

  it('leaves an existing icon library untouched', () => {
    const seeded = seedDefaultIconLibraryIfEmpty(createConfig(), [iconPair]).config
    const before = JSON.stringify(seeded.extra)

    const result = seedDefaultIconLibraryIfEmpty(seeded, [otherSingleIcon])

    expect(result.changed).toBe(false)
    expect(result.config).toBe(seeded)
    expect(JSON.stringify(seeded.extra)).toBe(before)
  })
})
