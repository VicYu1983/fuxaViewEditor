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
  it('writes default icons when the project library is empty', () => {
    const config = createConfig()

    expect(seedDefaultIconLibraryIfEmpty(config, [iconPair])).toBe(true)
    expect(getIconLibrary(config).map((icon) => icon.name)).toEqual(['門'])
  })

  it('leaves an existing icon library untouched', () => {
    const config = createConfig()
    seedDefaultIconLibraryIfEmpty(config, [iconPair])
    const before = JSON.stringify(config.extra)

    expect(seedDefaultIconLibraryIfEmpty(config, [otherSingleIcon])).toBe(false)
    expect(JSON.stringify(config.extra)).toBe(before)
  })
})
