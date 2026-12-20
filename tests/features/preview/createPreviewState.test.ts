// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import type { ParsedFuxaConfig } from '../../../src/domain/config/types'
import { createPreviewState } from '../../../src/features/preview/createPreviewState'

function makeConfig(views: Array<Record<string, unknown>>): ParsedFuxaConfig {
  return {
    originalText: '',
    rawConfig: { devices: {}, hmi: { views } },
    devices: {},
    views: [],
    sourceFormat: { lineEnding: '\n', hasTrailingNewline: false },
  } as unknown as ParsedFuxaConfig
}

const runtime = {
  Parser: DOMParser,
  serialize: (doc: XMLDocument) => new XMLSerializer().serializeToString(doc),
  crypto: globalThis.crypto,
}

describe('createPreviewState', () => {
  it('builds preview state for a selected view without a model', () => {
    const view = {
      id: 'v1',
      name: 'Main',
      profile: { width: 800, height: 600 },
      items: {},
      svgcontent: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"></svg>',
    }
    const state = createPreviewState(
      makeConfig([view]),
      { key: 'v1', id: 'v1', name: 'Main', width: 800, height: 600 } as never,
      new Map(),
      runtime,
    )

    expect(state.width).toBe(800)
    expect(state.height).toBe(600)
    expect(state.error).toBeUndefined()
    expect(state.svgMarkup).toContain('viewBox="0 0 800 600"')
  })

  it('returns fallback dimensions and the error message when previewing fails', () => {
    const state = createPreviewState(
      makeConfig([{
        id: 'v1',
        name: 'Main',
        profile: { width: 640, height: 480 },
        svgcontent: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
      }]),
      { key: 'v1', id: 'v1', name: 'Main', width: 640, height: 480 } as never,
      new Map(),
      {
        ...runtime,
        Parser: class {
          parseFromString(): XMLDocument {
            throw new Error('解析失敗')
          }
        } as unknown as typeof DOMParser,
      },
    )

    expect(state).toEqual({ width: 640, height: 480, error: '解析失敗' })
  })

  it('uses default dimensions when the selected view is missing or has no profile size', () => {
    const missing = createPreviewState(
      makeConfig([]),
      { key: 'v1', id: 'v1', name: 'Main' } as never,
      new Map(),
      runtime,
    )
    expect(missing).toMatchObject({ width: 1024, height: 768 })

    const invalidView = createPreviewState(
      makeConfig([{ id: 'v2', name: 'Broken', profile: { width: -1, height: 0 } }]),
      { key: 'v2', id: 'v2', name: 'Broken' } as never,
      new Map(),
      runtime,
    )
    expect(invalidView).toMatchObject({
      width: 1024,
      height: 768,
      error: 'View 缺少有效的 SVG 內容。',
    })
  })
})
