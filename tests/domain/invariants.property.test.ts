// @vitest-environment jsdom
// 屬性式檢查（固定組合）：樓層數 1～4、系統數 1～2、平面圖開關 開／關，驗證 INV-7 與 INV-8。
import { describe, expect, it } from 'vitest'
import {
  exportText,
  summarizeFloorButtons,
} from '../helpers/fuxaRoundTrip'

interface ViewRecord {
  id: string
  name: string
  profile: { width: number; height: number }
  items: Record<string, unknown>
  svgcontent: string
  type: string
}

const SVG = '<svg xmlns="http://www.w3.org/2000/svg"><g><title>Layer 1</title></g></svg>'

function buildConfig(
  floorCount: number,
  systemCount: number,
  floorPlanEnabled: boolean,
): { config: string; floorViews: ViewRecord[] } {
  const floorViews: ViewRecord[] = []
  for (let systemIndex = 0; systemIndex < systemCount; systemIndex += 1) {
    for (let floor = 1; floor <= floorCount; floor += 1) {
      floorViews.push({
        id: `v_s${systemIndex}_f${floor}`,
        name: `系統${systemIndex}/${floor}F`,
        profile: { width: 800, height: 600 },
        items: {},
        svgcontent: SVG,
        type: 'svg',
      })
    }
  }
  const main: ViewRecord = {
    id: 'v_main',
    name: 'MainView',
    profile: { width: 800, height: 600 },
    items: {},
    svgcontent: SVG,
    type: 'svg',
  }
  const floorPlanViewIds = floorPlanEnabled && floorViews.length > 0
    ? [floorViews[0]!.id]
    : []
  const config = {
    devices: {
      '0': {
        id: '0',
        name: 'FUXA',
        enabled: true,
        property: { delay: 10 },
        type: 'FuxaServer',
        polling: 1000,
        tags: {},
      },
    },
    hmi: { views: [main, ...floorViews] },
    extra: {
      fuxaSetting: {
        floorPlanViewIds,
      },
    },
  }
  return { config: JSON.stringify(config), floorViews }
}

describe('property checks for floor-view invariants', () => {
  for (const floorCount of [1, 2, 3, 4]) {
    for (const systemCount of [1, 2]) {
      for (const floorPlanEnabled of [false, true]) {
        const label = `樓層數=${floorCount}, 系統數=${systemCount}, 平面圖=${floorPlanEnabled ? '開' : '關'}`

        it(`INV-7: ${label}`, () => {
          const { config, floorViews } = buildConfig(floorCount, systemCount, floorPlanEnabled)
          const output = parseOutput(exportText(config))
          const summary = summarizeFloorButtons(exportText(config))
          for (const view of floorViews) {
            const items = viewItems(output, view.id)
            const buttonItems = Object.values(items)
              .filter((item) => item.name === 'fuxa_building_floor_button')
            const viewSummary = summary[view.id]!
            if (floorCount > 1) {
              expect(buttonItems, view.name).toHaveLength(floorCount)
              expect(viewSummary.buttons, view.name).toHaveLength(floorCount)
              expect(viewSummary.buttonElementCount, view.name).toBe(floorCount)
              expect(viewSummary.buttonElementIds, view.name).toHaveLength(floorCount)
              expect(viewSummary.buttons.every((button) => button.hasGroup), view.name).toBe(true)
            } else {
              expect(buttonItems, view.name).toHaveLength(0)
              expect(viewSummary.buttons, view.name).toHaveLength(0)
              expect(viewSummary.buttonElementCount, view.name).toBe(0)
              expect(viewSummary.buttonElementIds, view.name).toHaveLength(0)
            }
          }
        })

        it(`INV-8: ${label}`, () => {
          const { config, floorViews } = buildConfig(floorCount, systemCount, floorPlanEnabled)
          const output = parseOutput(exportText(config))
          for (const view of floorViews) {
            if (floorPlanEnabled && view.id === floorViews[0]!.id) {
              const items = viewItems(output, view.id)
              const names = Object.values(items).map((item) => item.name)
              expect(names, view.name).not.toContain('fuxa_floor_section_title')
              expect(names, view.name).not.toContain('fuxa_floor_section_frame')
              const svg = viewSvg(output, view.id)
              expect(svg, view.name).not.toContain('fuxa_floor_section_title')
              expect(svg, view.name).not.toContain('fuxa_floor_section_frame')
              const artifacts = (output.extra?.fuxaSetting?.floorGroupArtifacts ?? {}) as
                Record<string, unknown>
              expect(artifacts[view.id] ?? {}, view.name).toEqual({})
            }
          }
        })
      }
    }
  }
})

interface OutputView {
  id: string
  svgcontent?: string
  items?: Record<string, { name?: unknown }>
}

interface OutputConfig {
  hmi: { views: OutputView[] }
  extra?: { fuxaSetting?: Record<string, unknown> }
}

function parseOutput(text: string): OutputConfig {
  return JSON.parse(text) as OutputConfig
}

function viewItems(output: OutputConfig, viewId: string): Record<string, { name?: unknown }> {
  return output.hmi.views.find((view) => view.id === viewId)?.items ?? {}
}

function viewSvg(output: OutputConfig, viewId: string): string {
  return output.hmi.views.find((view) => view.id === viewId)?.svgcontent ?? ''
}
