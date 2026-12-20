// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { measureSvgBounds } from '../../../src/app/lib/measureSvgBounds'
import { FLOOR_LAYOUT_MARKER } from '../../../src/domain/svg/floorArtifactKeys'

interface Bounds {
  x: number
  y: number
  width: number
  height: number
}

interface MeasuredNode {
  transform: string | null
  viewBox: string | null
}

const originalDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'getBBox')
let nextBounds: Bounds = { x: 10, y: 20, width: 30, height: 40 }
let measured: MeasuredNode[] = []

function installGetBBox() {
  Object.defineProperty(Element.prototype, 'getBBox', {
    configurable: true,
    writable: true,
    value(this: Element) {
      const svg = this.parentNode as Element | null
      measured.push({
        transform: this.getAttribute('transform'),
        viewBox: svg?.getAttribute('viewBox') ?? null,
      })
      return nextBounds
    },
  })
}

function parseSvg(markup: string): XMLDocument {
  return new DOMParser().parseFromString(markup, 'image/svg+xml')
}

function tempSvg(): Element | null {
  return document.body.querySelector('svg[visibility="hidden"]')
}

describe('measureSvgBounds', () => {
  beforeEach(() => {
    measured = []
    nextBounds = { x: 10, y: 20, width: 30, height: 40 }
    installGetBBox()
  })

  afterEach(() => {
    if (originalDescriptor) {
      Object.defineProperty(Element.prototype, 'getBBox', originalDescriptor)
    } else {
      delete (Element.prototype as unknown as { getBBox?: unknown }).getBBox
    }
  })

  it('measures the matching node and removes the temporary SVG afterwards', () => {
    const doc = parseSvg(
      '<svg viewBox="0 0 800 600"><g id="target" transform="translate(5,5)"></g></svg>',
    )

    expect(measureSvgBounds(doc, 'target')).toEqual({ x: 10, y: 20, width: 30, height: 40 })
    expect(measured).toEqual([{ transform: 'translate(5,5)', viewBox: '0 0 800 600' }])
    expect(tempSvg()).toBeNull()
  })

  it('drops the transform of floor layout markers before measuring', () => {
    const doc = parseSvg(
      `<svg viewBox="0 0 800 600"><g id="layout" data-fuxa-floor-layout="${FLOOR_LAYOUT_MARKER}" transform="translate(5,5)"></g></svg>`,
    )

    measureSvgBounds(doc, 'layout')
    expect(measured[0]?.transform).toBeNull()
  })

  it('falls back to the default viewBox when the source SVG has none', () => {
    const doc = parseSvg('<svg><g id="target"></g></svg>')

    measureSvgBounds(doc, 'target')
    expect(measured[0]?.viewBox).toBe('0 0 1000 1000')
  })

  it('throws when the requested node does not exist', () => {
    const doc = parseSvg('<svg><g id="other"></g></svg>')

    expect(() => measureSvgBounds(doc, 'target')).toThrow('找不到對應的 SVG 元件。')
    expect(tempSvg()).toBeNull()
  })

  it.each([
    { x: 0, y: 0, width: 0, height: 10 },
    { x: 0, y: 0, width: 10, height: -1 },
    { x: Number.NaN, y: 0, width: 10, height: 10 },
  ])('rejects an invalid bounding box and still cleans up: %o', (bounds) => {
    nextBounds = bounds
    const doc = parseSvg('<svg><g id="target"></g></svg>')

    expect(() => measureSvgBounds(doc, 'target')).toThrow('無法取得有效的 SVG 外框。')
    expect(tempSvg()).toBeNull()
  })
})
