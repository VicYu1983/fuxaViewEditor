// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import {
  createBrowserSvgDeps,
  createBrowserSvgParserDeps,
} from '../../../src/app/lib/browserSvgDeps'

describe('browserSvgDeps', () => {
  it('provides the browser DOMParser and crypto', () => {
    const deps = createBrowserSvgParserDeps()
    expect(deps.Parser).toBe(DOMParser)
    expect(deps.crypto).toBe(window.crypto)
  })

  it('parses and serializes SVG documents', () => {
    const deps = createBrowserSvgDeps()
    const doc = new deps.Parser().parseFromString(
      '<svg xmlns="http://www.w3.org/2000/svg"><g><title>Layer 1</title></g></svg>',
      'image/svg+xml',
    )

    expect(doc.documentElement.localName).toBe('svg')
    expect(deps.serialize(doc)).toContain('Layer 1')
  })
})
