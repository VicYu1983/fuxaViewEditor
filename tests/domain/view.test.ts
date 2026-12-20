import { describe, expect, it } from 'vitest'
import { hasViewShape, removeLayoutViewReferences } from '../../src/domain/views/view'

describe('View domain helpers', () => {
  it('validates FUXA View shape without accepting an array as items', () => {
    expect(hasViewShape({ id: 'v1', items: {}, svgcontent: '<svg/>' })).toBe(true)
    expect(hasViewShape({ id: 'v1', items: [], svgcontent: '<svg/>' })).toBe(false)
    expect(hasViewShape({ id: 'v1', items: {}, svgcontent: null })).toBe(false)
    expect(hasViewShape(null)).toBe(false)
  })

  it('removes nested navigation entries and redirects the start View', () => {
    const layout = {
      start: 'old',
      navigation: {
        items: [
          {
            text: 'Group',
            view: 'other',
            children: [
              { text: 'Remove me', view: 'old' },
              { text: 'Keep me', view: 'other' },
            ],
          },
          { text: 'Remove group', view: 'old', children: [] },
        ],
      },
      metadata: { lastVisited: 'old' },
    }
    const original = structuredClone(layout)

    const result = removeLayoutViewReferences(layout, 'old', 'other')

    expect(result.removed).toBe(3)
    expect(result.layout).toEqual({
      start: 'other',
      navigation: {
        items: [{
          text: 'Group',
          view: 'other',
          children: [{ text: 'Keep me', view: 'other' }],
        }],
      },
      metadata: { lastVisited: 'old' },
    })
    expect(layout).toEqual(original)
  })

  it('removes object references but preserves the special start field', () => {
    const layout = {
      start: 'old',
      nested: { view: 'old', start: 'old' },
      list: [{ other: { view: 'old' } }],
    }
    const original = structuredClone(layout)

    const result = removeLayoutViewReferences(layout, 'old', 'replacement')

    expect(result.removed).toBe(3)
    expect(result.layout).toEqual({
      start: 'replacement',
      nested: { start: 'old' },
      list: [{ other: {} }],
    })
    expect(layout).toEqual(original)
  })
})
