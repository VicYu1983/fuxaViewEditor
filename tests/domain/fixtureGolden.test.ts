// @vitest-environment jsdom
// Golden 摘要：對每份 fixture 以固定隨機來源與時間匯出，記錄受管樓層元件的摘要。
// 快照變動時，必須在 PR 說明中解釋原因（docs/EXTRA_SOURCE_OF_TRUTH.md §9.1）。
import { describe, expect, it } from 'vitest'
import type { RandomValuesProvider } from '../../src/domain/ids'
import { exportText, readFixture, summarizeFloorButtons } from '../helpers/fuxaRoundTrip'

const FIXTURES = [
  'fuxa-empty-project.json',
  'floor-demo.json',
  'floor-demo2.json',
  'real-components.json',
  '旭峰建設.json',
]

const MANAGED_FLOOR_ITEM_NAMES = new Set([
  'fuxa_building_floor_button',
  'fuxa_floor_section_title',
  'fuxa_floor_section_frame',
])

function deterministicRandomValues(seed = 1): RandomValuesProvider {
  let state = seed
  return {
    getRandomValues(bytes) {
      for (let index = 0; index < bytes.length; index += 1) {
        state = (state * 1664525 + 1013904223) >>> 0
        bytes[index] = state & 0xff
      }
      return bytes
    },
  }
}

interface OutputView {
  id: string
  name?: string
  items?: Record<string, { name?: unknown; type?: unknown; property?: { text?: unknown } }>
}

function managedSummary(text: string): unknown {
  const config = JSON.parse(text) as { hmi: { views: OutputView[] } }
  const buttons = summarizeFloorButtons(text)
  return config.hmi.views.map((view) => ({
    id: view.id,
    name: view.name,
    floorButtons: buttons[view.id],
    managedItems: Object.entries(view.items ?? {})
      .filter(([, item]) => MANAGED_FLOOR_ITEM_NAMES.has(String(item.name)))
      .map(([id, item]) => ({
        id,
        name: item.name,
        type: item.type,
        text: item.property?.text,
      }))
      .sort((left, right) => left.id.localeCompare(right.id)),
  }))
}

describe('fixture golden summaries', () => {
  for (const fixture of FIXTURES) {
    it(`受管樓層元件摘要：${fixture}`, () => {
      const text = exportText(readFixture(fixture), {
        crypto: deterministicRandomValues(),
        now: () => 1700000000000,
      })
      expect(managedSummary(text)).toMatchSnapshot()
    })
  }
})
