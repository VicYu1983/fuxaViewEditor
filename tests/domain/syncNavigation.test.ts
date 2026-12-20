import { describe, expect, it } from 'vitest'
import type { FuxaConfig } from '../../src/domain/config/types'
import {
  navigationNeedsSync,
  removeRenamedViewNavigationItems,
  syncNavigationItems,
} from '../../src/domain/views/syncNavigation'

describe('syncNavigationItems', () => {
  it('creates one navigation item per floor system pointing to its lowest floor', () => {
    const config: FuxaConfig = {
      devices: {},
      hmi: {
        views: [
          { id: 'main', name: 'MainView' },
          { id: 'floor-3', name: '排風系統/3F' },
          { id: 'floor-1', name: '排風系統/1F' },
          { id: 'floor-2', name: '泵浦/2F' },
        ],
        layout: {
          navigation: {
            items: [{ text: '自訂快捷', view: 'main', icon: 'star', custom: true }],
          },
        },
      },
    }

    expect(navigationNeedsSync(config)).toBe(true)
    const synced = syncNavigationItems(config)
    expect(synced).not.toBe(config)
    const navigation = synced.hmi.layout as {
      navigation: { items: Array<{ text: string; view: string }> }
    }
    expect(navigation.navigation.items).toEqual([
      expect.objectContaining({ text: 'MainView', view: 'main' }),
      expect.objectContaining({ text: '排風系統', view: 'floor-1' }),
      expect.objectContaining({ text: '泵浦', view: 'floor-2' }),
      { text: '自訂快捷', view: 'main', icon: 'star', custom: true },
    ])
    expect(navigationNeedsSync(synced)).toBe(false)
    expect(syncNavigationItems(synced)).toBe(synced)
    expect(navigationNeedsSync(config)).toBe(true)
  })

  it('drops the pre-rename label of a renamed view but keeps custom entries', () => {
    const config: FuxaConfig = {
      devices: {},
      hmi: {
        views: [
          { id: 'v1', name: '新名稱' },
          { id: 'v2', name: '其他' },
        ],
        layout: {
          navigation: {
            items: [
              { text: '舊名稱', view: 'v1', icon: 'star', custom: false },
              { text: '自訂快捷', view: 'v1', icon: 'star', custom: true },
            ],
          },
        },
      },
    }

    const cleaned = removeRenamedViewNavigationItems(config, 'v1', '舊名稱')
    expect(cleaned).not.toBe(config)
    const synced = syncNavigationItems(cleaned)
    const navigation = synced.hmi.layout as {
      navigation: { items: Array<{ text: string; view: string }> }
    }
    expect(navigation.navigation.items.map((item) => item.text)).toEqual(['新名稱', '其他', '自訂快捷'])
    expect(config.hmi.layout).toEqual({
      navigation: {
        items: [
          { text: '舊名稱', view: 'v1', icon: 'star', custom: false },
          { text: '自訂快捷', view: 'v1', icon: 'star', custom: true },
        ],
      },
    })
    expect(removeRenamedViewNavigationItems(synced, 'v1', '舊名稱')).toBe(synced)
  })
})
