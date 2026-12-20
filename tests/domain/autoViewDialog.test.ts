import { describe, expect, it } from 'vitest'
import { AUTO_FILLED_TAG_DESCRIPTION, type IndexedTag } from '../../src/domain/tags/index'
import {
  classifyTagsForViews,
  DEFAULT_AUTO_VIEW_MAPPING,
  UNCLASSIFIED_VIEW_NAME,
} from '../../src/domain/views/autoViewMapping'
import { DEFAULT_AUTO_STATE_MAPPING } from '../../src/domain/views/autoViewStateMapping'
import {
  buildAutoViewPreviewGroups,
  countAutoViewViewsToCreate,
  countExcludedAutoFilledTags,
  countNonBaSystemTags,
  filterPreviewGroupsByMatch,
} from '../../src/domain/views/autoViewDialog'

function tag(id: string, name: string, record: Record<string, unknown> = {}): IndexedTag {
  return {
    id,
    name,
    type: 'Bool',
    memaddress: '000000',
    deviceId: 'dev',
    deviceName: 'DevA',
    floor: '',
    record,
  } as unknown as IndexedTag
}

const viewOptions = {
  stateMapping: DEFAULT_AUTO_STATE_MAPPING,
  icons: [],
  coilSwitchEnabled: true,
  iconOverrides: {},
}

describe('buildAutoViewPreviewGroups', () => {
  it('includes non-empty classification groups and an unclassified group', () => {
    const classification = classifyTagsForViews(
      [tag('t1', 'B1F消防泵運轉'), tag('t2', '一般點位')],
      DEFAULT_AUTO_VIEW_MAPPING,
    )
    const groups = buildAutoViewPreviewGroups(classification, viewOptions)

    expect(groups.map((group) => group.name)).toEqual(['消防系統', UNCLASSIFIED_VIEW_NAME])
    expect(groups[0]?.viewKey).toBe('消防系統')
    expect(groups[1]?.viewKey).toBe('__unclassified__')
    expect(groups.every((group) => group.plans.length > 0)).toBe(true)
  })
})

describe('filterPreviewGroupsByMatch', () => {
  it('filters plans by match state and drops empty groups', () => {
    const classification = classifyTagsForViews(
      [tag('t1', 'B1F消防泵運轉'), tag('t2', '一般點位')],
      DEFAULT_AUTO_VIEW_MAPPING,
    )
    const groups = buildAutoViewPreviewGroups(classification, viewOptions)
    const unmatched = filterPreviewGroupsByMatch(groups, false)
    const matched = filterPreviewGroupsByMatch(groups, true)

    expect(unmatched.flatMap((group) => group.plans)).toHaveLength(2)
    expect(matched.flatMap((group) => group.plans)).toHaveLength(0)
  })
})

describe('AutoView counts', () => {
  it('counts views with unclassified and BA options', () => {
    const classification = classifyTagsForViews(
      [tag('t1', '消防泵'), tag('t2', '一般點位')],
      DEFAULT_AUTO_VIEW_MAPPING,
    )
    expect(countAutoViewViewsToCreate(classification, false)).toBe(2)
    expect(countAutoViewViewsToCreate(classification, true)).toBe(3)

    const empty = classifyTagsForViews([], DEFAULT_AUTO_VIEW_MAPPING)
    expect(countAutoViewViewsToCreate(empty, false)).toBe(0)
  })

  it('counts excluded auto-filled and system tags', () => {
    const tags = [
      tag('auto', 'Auto', { description: AUTO_FILLED_TAG_DESCRIPTION }),
      tag('sys', 'voiceOn'),
      tag('normal', 'Pump'),
    ]
    expect(countExcludedAutoFilledTags(tags, false)).toBe(1)
    expect(countExcludedAutoFilledTags(tags, true)).toBe(0)
    expect(countNonBaSystemTags(tags)).toBe(1)
  })
})
