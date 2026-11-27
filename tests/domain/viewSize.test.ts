// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import type { FuxaConfig } from '../../src/domain/config/types'
import {
  DEFAULT_VIEW_HEIGHT,
  DEFAULT_VIEW_WIDTH,
  getViewSize,
  updateAllViewSizes,
} from '../../src/domain/views/viewSize'

function viewSvg(width: number, height: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><g /></svg>`
}

function makeConfig(): FuxaConfig {
  return {
    devices: {},
    hmi: {
      views: [
        {
          id: 'v1',
          name: 'MainView',
          profile: { width: 1024, height: 768, bkcolor: '#123456ff' },
          items: {},
          svgcontent: viewSvg(1024, 768),
        },
        {
          id: 'v2',
          name: 'SecondView',
          profile: { width: 800, height: 600 },
          items: {},
          svgcontent: viewSvg(800, 600),
        },
        {
          id: 'v3',
          name: 'LegacyView',
          items: {},
          svgcontent: viewSvg(1024, 768),
        },
      ],
    },
  }
}

function rootOf(view: unknown): Element {
  const svgcontent = (view as { svgcontent: string }).svgcontent
  return new DOMParser().parseFromString(svgcontent, 'image/svg+xml').documentElement
}

describe('viewSize', () => {
  it('uses 1680x1050 as the default size', () => {
    expect(DEFAULT_VIEW_WIDTH).toBe(1680)
    expect(DEFAULT_VIEW_HEIGHT).toBe(1050)
    expect(getViewSize(undefined)).toEqual({ width: 1680, height: 1050 })
  })

  it('updates every existing view profile and SVG canvas', () => {
    const source = makeConfig()
    const result = updateAllViewSizes(
      source,
      { width: 1680, height: 1050 },
      DOMParser,
      (doc) => new XMLSerializer().serializeToString(doc),
    )

    expect(result.changed).toBe(true)
    expect(result.config).not.toBe(source)
    for (const view of result.config.hmi.views as Array<Record<string, unknown>>) {
      expect(view.profile).toMatchObject({ width: 1680, height: 1050 })
      const root = rootOf(view)
      expect(root.getAttribute('width')).toBe('1680')
      expect(root.getAttribute('height')).toBe('1050')
      expect(root.getAttribute('viewBox')).toBe('0 0 1680 1050')
    }
    expect((result.config.hmi.views[0] as Record<string, unknown>).profile)
      .toMatchObject({ bkcolor: '#123456ff' })
  })

  it('returns the source unchanged when every view already matches', () => {
    const source = makeConfig()
    const resized = updateAllViewSizes(
      source,
      { width: 1680, height: 1050 },
      DOMParser,
      (doc) => new XMLSerializer().serializeToString(doc),
    ).config
    const result = updateAllViewSizes(
      resized,
      { width: 1680, height: 1050 },
      DOMParser,
      (doc) => new XMLSerializer().serializeToString(doc),
    )

    expect(result.changed).toBe(false)
    expect(result.config).toBe(resized)
  })

  it('rejects invalid dimensions', () => {
    expect(() => updateAllViewSizes(
      makeConfig(),
      { width: 0, height: 1050 },
      DOMParser,
      (doc) => new XMLSerializer().serializeToString(doc),
    )).toThrow('View 寬度必須大於 0。')
  })
})
