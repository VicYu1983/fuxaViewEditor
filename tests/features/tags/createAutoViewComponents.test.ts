import { describe, expect, it } from 'vitest'
import type { ExportViewModel } from '../../../src/domain/config/prepareFuxaConfigExport'
import type { AutoViewDevicePlan, AutoViewPlannedComponent } from '../../../src/domain/views/autoViewComponentPlans'
import { createAutoViewComponents } from '../../../src/features/tags/createAutoViewComponents'
import { FakeSvgParser } from '../../helpers/fakeParser'

function planOf(components: AutoViewPlannedComponent[]): AutoViewDevicePlan {
  return {
    key: 'key',
    viewKey: 'view',
    base: 'pump',
    tags: [],
    autoIconId: '',
    overrideValue: 'auto',
    iconId: '',
    components,
    warnings: [],
  }
}

function makeModel(components: ExportViewModel['components'] = []): ExportViewModel {
  return {
    viewId: 'view-1',
    components,
    grid: {
      columns: 4,
      originX: 20,
      originY: 20,
      gapX: 20,
      gapY: 20,
      labelPosition: 'above',
      labelOffset: 4,
      labelFontSize: 14,
      iconScale: 100,
    },
    floorGroupFrame: {
      fill: '#ffffff',
      fillOpacity: 0.5,
      stroke: '#000000',
      strokeWidth: 1,
      cornerRadius: 4,
      padding: 8,
    },
    floorTitles: {},
    floorTitleIds: {},
    floorFrames: {},
    floorFrameIds: {},
    floorFrameShapeIds: {},
  }
}

function makeRuntime() {
  let sequence = 1
  return {
    Parser: FakeSvgParser,
    serialize: () => '<svg></svg>',
    crypto: {
      getRandomValues(bytes: Uint8Array<ArrayBuffer>) {
        bytes.fill(sequence)
        sequence += 1
        return bytes
      },
    },
  }
}

describe('createAutoViewComponents', () => {
  it('appends planned switch, rect, icon, pair and multi-state components with unique ids', () => {
    const existing = {
      key: 'existing-1',
      seq: 3,
      tagId: 't0',
      label: 'Old',
      template: 'rect' as const,
      shapeId: 'SHE_old',
      labelId: 'svg_old',
      managed: true as const,
    }
    const model = makeModel([existing])
    const plans = [
      planOf([
        {
          kind: 'switch',
          label: 'Switch',
          tagIds: ['t1'],
          tagNames: ['Switch'],
          warnings: [],
        },
        {
          kind: 'rect',
          label: 'Rect',
          tagIds: [],
          tagNames: [],
          warnings: [],
        },
      ]),
      planOf([
        {
          kind: 'icon',
          label: 'Icon',
          tagIds: ['t2'],
          tagNames: ['Icon'],
          iconId: 'single-icon',
          warnings: [],
        },
        {
          kind: 'pair',
          label: 'Pair',
          tagIds: ['t3'],
          tagNames: ['Pair'],
          normalIconId: 'normal-icon',
          alarmIconId: 'alarm-icon',
          invertIconState: true,
          warnings: [],
        },
        {
          kind: 'multi',
          label: 'Multi',
          tagIds: ['t4'],
          tagNames: ['Multi'],
          normalIconId: 'normal-icon',
          multiIconSetId: 'multi-set',
          multiBindings: [
            { stateKey: 'normal', stateName: 'Normal', iconId: 'normal-icon', tagId: 't4' },
            { stateKey: 'alarm', stateName: 'Alarm', iconId: 'alarm-icon', tagId: 't5' },
          ],
          warnings: [],
        },
      ]),
    ]

    const result = createAutoViewComponents(makeModelModel(model), model, new Map([['view-1', model]]), plans, makeRuntime())

    expect(result.components[0]).toBe(existing)
    expect(result.components).toHaveLength(6)
    const created = result.components.slice(1)
    expect(created.map((component) => component.seq)).toEqual([4, 5, 6, 7, 8])
    expect(created.map((component) => component.template)).toEqual([
      'switch',
      'rect',
      'icon',
      'icon-pair',
      'icon-multi',
    ])
    expect(created[0]).toMatchObject({ label: 'Switch', tagId: 't1', shapeInnerIds: [expect.any(String)] })
    expect(created[1]).toMatchObject({ label: 'Rect', tagId: '', shapeInnerIds: [expect.any(String)] })
    expect(created[2]).toMatchObject({ label: 'Icon', tagId: 't2', iconId: 'single-icon', shapeInnerIds: [] })
    expect(created[3]).toMatchObject({
      label: 'Pair',
      tagId: 't3',
      normalIconId: 'normal-icon',
      alarmIconId: 'alarm-icon',
      invertIconState: true,
      shapeInnerIds: [],
    })
    expect(created[4]).toMatchObject({
      label: 'Multi',
      tagId: 't4',
      multiIconSetId: 'multi-set',
      shapeInnerIds: [],
    })
    const multi = created[4] as { multiStateBindings?: Array<{ stateKey: string; tagId: string; shapeId: string }> }
    expect(multi.multiStateBindings?.map(({ stateKey, tagId }) => ({ stateKey, tagId }))).toEqual([
      { stateKey: 'normal', tagId: 't4' },
      { stateKey: 'alarm', tagId: 't5' },
    ])
    expect(new Set(multi.multiStateBindings?.map((binding) => binding.shapeId)).size).toBe(2)

    const keys = result.components.map((component) => component.key)
    const shapeIds = result.components.flatMap((component) => [
      'shapeId' in component && typeof component.shapeId === 'string' ? component.shapeId : '',
      ...(component.template === 'icon-pair' && component.alarmShapeId ? [component.alarmShapeId] : []),
      ...(component.multiStateBindings?.map((binding) => binding.shapeId) ?? []),
    ]).filter(Boolean)
    expect(new Set(keys).size).toBe(keys.length)
    expect(new Set(shapeIds).size).toBe(shapeIds.length)
  })

  it('reuses the supplied id set when provided', () => {
    const model = makeModel()
    const usedIds = new Set(['SHE_used'])
    const runtime = makeRuntime()
    const result = createAutoViewComponents(
      makeModelModel(model),
      model,
      new Map([['view-1', model]]),
      [planOf([{ kind: 'rect', label: 'Rect', tagIds: [], tagNames: [], warnings: [] }])],
      runtime,
      usedIds,
    )

    const created = result.components[0]
    expect(created?.shapeId).not.toBe('SHE_used')
    expect(usedIds.has(created?.shapeId ?? '')).toBe(true)
  })
})

function makeModelModel(model: ExportViewModel) {
  return {
    devices: {},
    hmi: { views: [{ id: 'view-1', name: 'View 1', svgcontent: '', items: {} }] },
    extra: { fuxaSetting: { managedComponents: { 'view-1': model.components } } },
  } as never
}
