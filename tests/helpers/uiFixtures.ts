import type {
  IconAsset,
  IconPair,
  MultiStateIconSet,
  SingleIcon,
} from '../../src/domain/icons/iconLibrary'
import type { GeneratedComponent } from '../../src/domain/svg/validateGeneratedView'
import type { IndexedTag } from '../../src/domain/tags/index'
import type {
  AutoViewDevicePlan,
  AutoViewPlannedComponent,
  AutoViewPlanKind,
} from '../../src/domain/views/autoViewComponentPlans'

const PNG_DATA_URL = 'data:image/png;base64,AA=='

export function makeIconAsset(id: string): IconAsset {
  return { id, mimeType: 'image/png', dataUrl: PNG_DATA_URL }
}

export function makeSingleIcon(id = 'icon-1', name = 'pump'): SingleIcon {
  return { ...makeIconAsset(id), name }
}

export function makePairIcon(id = 'pair-1', name = 'pump-pair'): IconPair {
  return {
    id,
    name,
    type: 'pair',
    normal: makeIconAsset(`${id}-normal`),
    alarm: makeIconAsset(`${id}-alarm`),
  }
}

export function makeMultiStateIcon(id = 'multi-1', name = 'pump-multi'): MultiStateIconSet {
  return {
    id,
    name,
    type: 'multi-state',
    normal: makeIconAsset(`${id}-normal`),
    states: [
      { key: 'running', name: '運轉', asset: makeIconAsset(`${id}-running`) },
      { key: 'stopped', name: '停止', asset: makeIconAsset(`${id}-stopped`) },
    ],
  }
}

export function makeTag(overrides: Partial<IndexedTag> = {}): IndexedTag {
  return {
    id: 'tag-1',
    name: 'Pump Run',
    type: 'Bool',
    memaddress: '000000',
    deviceId: 'dev-1',
    deviceName: 'PLC-A',
    floor: '1F',
    record: { id: 'tag-1', name: 'Pump Run', type: 'Bool', address: 1 },
    ...overrides,
  }
}

export function makePlanComponent(
  kind: AutoViewPlanKind,
  overrides: Partial<AutoViewPlannedComponent> = {},
): AutoViewPlannedComponent {
  return {
    kind,
    label: 'Pump',
    tagIds: ['tag-1'],
    tagNames: ['Pump Run'],
    warnings: [],
    ...overrides,
  }
}

export function makePlan(overrides: Partial<AutoViewDevicePlan> = {}): AutoViewDevicePlan {
  return {
    key: 'Main::pump',
    viewKey: 'Main',
    base: 'pump',
    tags: [makeTag()],
    autoIconId: '',
    overrideValue: 'auto',
    iconId: '',
    components: [makePlanComponent('rect')],
    warnings: [],
    ...overrides,
  }
}

export function makeGeneratedComponent(
  overrides: Partial<GeneratedComponent> = {},
): GeneratedComponent {
  return {
    key: 'c1',
    tagId: 'tag-1',
    shapeId: 'shape-1',
    label: 'Pump',
    ...overrides,
  }
}
