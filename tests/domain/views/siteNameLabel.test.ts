// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import type { FuxaConfig } from '../../../src/domain/config/types'
import type { SvgParser } from '../../../src/domain/svg/parseSvg'
import {
  getSiteName,
  getSiteNameSettings,
  updateAllSiteNameLabels,
  upsertSiteNameLabel,
  type SiteNameLabelRuntime,
} from '../../../src/domain/views/siteNameLabel'

const runtime: SiteNameLabelRuntime = {
  Parser: DOMParser,
  serialize: (doc) => new XMLSerializer().serializeToString(doc),
  crypto: globalThis.crypto,
}

function makeConfig(svgMarkup?: string): FuxaConfig {
  return {
    devices: {},
    hmi: {
      views: [{
        id: 'v1',
        name: 'Main',
        profile: { width: 800, height: 600 },
        items: {},
        svgcontent: svgMarkup
          ?? '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><g id="layer"><rect id="box" x="0" y="0" width="10" height="10"/></g></svg>',
      }],
    },
    extra: { fuxaSetting: { version: 2, unknownKey: 'keep', other: { nested: true } } },
  }
}

function viewOf(config: FuxaConfig): Record<string, unknown> {
  return config.hmi.views[0] as unknown as Record<string, unknown>
}

function parseView(view: Record<string, unknown>): XMLDocument {
  return new DOMParser().parseFromString(String(view.svgcontent), 'image/svg+xml')
}

function siteNameNodes(doc: XMLDocument): Element[] {
  return Array.from(doc.getElementsByTagName('text'))
    .filter((node) => node.getAttribute('data-name') === 'site_name')
}

describe('siteNameLabel', () => {
  it('reads defaults and normalizes stored settings', () => {
    const config = makeConfig()
    expect(getSiteNameSettings(config)).toMatchObject({ name: '' })
    expect(getSiteName(config)).toBe('')

    const stored = makeConfig()
    const settings = (stored.extra as { fuxaSetting: Record<string, unknown> }).fuxaSetting
    settings.siteNameLabel = {
      name: '廠區A',
      color: '#AABBCC',
      fontSize: 24,
      bold: true,
      italic: true,
      underline: true,
    }
    expect(getSiteNameSettings(stored)).toEqual({
      name: '廠區A',
      color: '#aabbcc',
      fontSize: 24,
      bold: true,
      italic: true,
      underline: true,
    })
    expect(getSiteName(stored)).toBe('廠區A')

    settings.siteNameLabel = { name: 'A', color: 'red', fontSize: 2, bold: 'yes' }
    const fallback = getSiteNameSettings(stored)
    expect(fallback.color).toMatch(/^#[\da-f]{6}$/i)
    expect(fallback.fontSize).toBeGreaterThanOrEqual(8)
    expect(fallback.bold).toBe(false)
  })

  it('adds a single site name label with clamped style and preserves unknown extra keys', () => {
    const config = makeConfig()
    const result = updateAllSiteNameLabels(config, {
      name: '  廠區A  ',
      color: '#AABBCC',
      fontSize: 999,
      bold: true,
    }, runtime)

    expect(result.changed).toBe(true)
    expect(result.config).not.toBe(config)
    expect(viewOf(config).svgcontent).toContain('<g id="layer">')

    const settings = getSiteNameSettings(result.config)
    expect(settings).toEqual({
      name: '廠區A',
      color: '#aabbcc',
      fontSize: 72,
      bold: true,
      italic: false,
      underline: false,
    })
    const toolSettings = (result.config.extra as { fuxaSetting: Record<string, unknown> }).fuxaSetting
    expect(toolSettings.siteNameLabel).toEqual(settings)
    expect(toolSettings.unknownKey).toBe('keep')
    expect(toolSettings.other).toEqual({ nested: true })
    expect(toolSettings.version).toBe(2)

    const view = viewOf(result.config)
    const items = view.items as Record<string, Record<string, unknown>>
    const labelEntries = Object.entries(items).filter(([, item]) => item.name === 'site_name')
    expect(labelEntries).toHaveLength(1)
    const [labelId, labelItem] = labelEntries[0]!
    expect(labelItem).toMatchObject({
      id: labelId,
      type: 'svg-ext-shapes-text',
      name: 'site_name',
      label: 'Shapes',
      hide: false,
      lock: false,
    })
    const doc = parseView(view)
    const labels = siteNameNodes(doc)
    expect(labels).toHaveLength(1)
    const label = labels[0]!
    expect(label.getAttribute('id')).toBe(labelId)
    expect(label.textContent).toBe('廠區A')
    expect(label.getAttribute('x')).toBe('780')
    expect(label.getAttribute('y')).toBe('580')
    expect(label.getAttribute('fill')).toBe('#aabbcc')
    expect(label.getAttribute('font-size')).toBe('72')
    expect(label.getAttribute('font-weight')).toBe('bold')
    expect(label.getAttribute('font-style')).toBe('normal')
    expect(label.getAttribute('text-decoration')).toBe('none')
    expect(label.getAttribute('text-anchor')).toBe('end')
  })

  it('returns the same config when nothing changes', () => {
    const first = updateAllSiteNameLabels(makeConfig(), { name: '廠區A' }, runtime)
    const second = updateAllSiteNameLabels(first.config, { name: '廠區A' }, runtime)

    expect(second.changed).toBe(false)
    expect(second.config).toBe(first.config)
  })

  it('updates an existing label in place and removes duplicate labels', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><g id="layer">'
      + '<text id="site_1" data-name="site_name" fill="#000000">Old</text>'
      + '<text id="site_2" data-name="site_name">Duplicate</text>'
      + '</g></svg>'
    const config = makeConfig(svg)
    const view = viewOf(config)
    ;(view.items as Record<string, unknown>).site_1 = {
      id: 'site_1',
      name: 'site_name',
      type: 'svg-ext-shapes-text',
    }
    ;(view.items as Record<string, unknown>).site_2 = {
      id: 'site_2',
      name: 'site_name',
      type: 'svg-ext-shapes-text',
    }

    const result = updateAllSiteNameLabels(config, { name: '新名稱', color: '#123456' }, runtime)
    expect(result.changed).toBe(true)
    const nextView = viewOf(result.config)
    const doc = parseView(nextView)
    const labels = siteNameNodes(doc)
    expect(labels.map((label) => label.getAttribute('id'))).toEqual(['site_1'])
    expect(labels[0]?.textContent).toBe('新名稱')
    expect(labels[0]?.getAttribute('fill')).toBe('#123456')
    const items = nextView.items as Record<string, unknown>
    expect(items.site_1).toMatchObject({ id: 'site_1', name: 'site_name' })
  })

  it('removes label nodes and items when the name is cleared', () => {
    const added = updateAllSiteNameLabels(makeConfig(), { name: '廠區A', bold: true }, runtime)
    const cleared = updateAllSiteNameLabels(added.config, { name: '   ' }, runtime)

    expect(cleared.changed).toBe(true)
    expect(getSiteNameSettings(cleared.config).name).toBe('')
    const view = viewOf(cleared.config)
    const items = view.items as Record<string, Record<string, unknown>>
    expect(Object.values(items).filter((item) => item.name === 'site_name')).toHaveLength(0)
    expect(siteNameNodes(parseView(view))).toHaveLength(0)
  })

  it('does not modify views without svg content and reports no change when nothing needs work', () => {
    const view: Record<string, unknown> = { id: 'v1', name: 'Main' }
    expect(upsertSiteNameLabel(view, 'A', {
      color: '#000000',
      fontSize: 12,
      bold: false,
      italic: false,
      underline: false,
    }, new Set(), runtime)).toBe(false)

    const config = makeConfig()
    expect(updateAllSiteNameLabels(config, { name: '' }, runtime).changed).toBe(true)
    const cleared = updateAllSiteNameLabels(config, { name: '' }, runtime)
    const again = updateAllSiteNameLabels(cleared.config, { name: '' }, runtime)
    expect(again.changed).toBe(false)
    expect(again.config).toBe(cleared.config)
  })

  it('wraps parse failures with the view name', () => {
    let calls = 0
    class FlakyParser implements SvgParser {
      parseFromString(_source: string, mimeType: 'image/svg+xml'): XMLDocument {
        if (mimeType !== 'image/svg+xml') throw new Error('unexpected mime')
        calls += 1
        if (calls > 1) throw new Error('壞掉的 SVG')
        const root = { localName: 'svg', getAttribute: () => null }
        return {
          documentElement: root,
          getElementsByTagName: () => [],
        } as unknown as XMLDocument
      }
    }
    const config = makeConfig('<svg xmlns="http://www.w3.org/2000/svg"><g/></svg>')

    expect(() => updateAllSiteNameLabels(config, { name: 'A' }, {
      ...runtime,
      Parser: FlakyParser,
    })).toThrow('無法更新 View「Main」的案場名稱標籤：壞掉的 SVG')
  })
})
