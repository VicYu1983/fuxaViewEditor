import { describe, expect, it } from 'vitest'
import type { FuxaViewSummary } from '../../src/domain/config/types'
import type { IndexedTag } from '../../src/domain/tags/index'
import {
  areAlarmTargetsMissing,
  autoAlarmTargetViewId,
  buildTagAlarmDrafts,
  canSubmitTagAlarms,
  selectAlarmTags,
} from '../../src/domain/alarms/tagAlarmForm'

function tag(id: string, name = id): IndexedTag {
  return {
    id,
    name,
    type: 'Bool',
    memaddress: '000000',
    deviceId: 'dev',
    deviceName: 'DevA',
    floor: '',
    record: {},
  } as unknown as IndexedTag
}

const v1 = { id: 'v1', key: 'v1', name: 'View 1' } as FuxaViewSummary
const v2 = { id: 'v2', key: 'v2', name: 'View 2' } as FuxaViewSummary

describe('selectAlarmTags', () => {
  it('preserves id order and skips missing tags', () => {
    const tags = [tag('t1'), tag('t2')]
    expect(selectAlarmTags(tags, ['t2', 'missing', 't1']).map((item) => item.id))
      .toEqual(['t2', 't1'])
  })
})

describe('autoAlarmTargetViewId', () => {
  it('auto-selects only when exactly one view is available', () => {
    expect(autoAlarmTargetViewId([v1])).toBe('v1')
    expect(autoAlarmTargetViewId([v1, v2])).toBe('')
    expect(autoAlarmTargetViewId([])).toBe('')
    expect(autoAlarmTargetViewId(undefined)).toBe('')
  })
})

describe('areAlarmTargetsMissing', () => {
  const viewOptions = new Map([['t1', [v1]], ['t2', [v1, v2]]])

  it('requires every selected tag to have a valid target view', () => {
    expect(areAlarmTargetsMissing(
      [tag('t1'), tag('t2')],
      2,
      viewOptions,
      { t1: 'v1', t2: 'v2' },
    )).toBe(false)
    expect(areAlarmTargetsMissing(
      [tag('t1'), tag('t2')],
      2,
      viewOptions,
      { t1: 'v1', t2: 'v1' },
    )).toBe(false)
    expect(areAlarmTargetsMissing(
      [tag('t1')],
      2,
      viewOptions,
      { t1: 'v1' },
    )).toBe(true)
    expect(areAlarmTargetsMissing(
      [tag('t1')],
      1,
      viewOptions,
      { t1: 'v2' },
    )).toBe(true)
  })
})

describe('canSubmitTagAlarms', () => {
  it('requires a selection, non-blank text, and resolved targets', () => {
    expect(canSubmitTagAlarms(1, 'Alarm', false)).toBe(true)
    expect(canSubmitTagAlarms(0, 'Alarm', false)).toBe(false)
    expect(canSubmitTagAlarms(1, '  ', false)).toBe(false)
    expect(canSubmitTagAlarms(1, 'Alarm', true)).toBe(false)
  })
})

describe('buildTagAlarmDrafts', () => {
  it('applies inversion precedence and defaults the target view', () => {
    const drafts = buildTagAlarmDrafts([tag('t1', 'Pump'), tag('t2', 'Fan')], {
      text: 'Alarm',
      level: 'high',
      inversionByTag: new Map([['t1', false]]),
      inversionDrafts: { t1: true, t2: true },
      targetViewIds: { t1: 'v1' },
    })

    expect(drafts).toEqual([
      {
        tagId: 't1',
        tagName: 'Pump',
        text: 'Alarm',
        level: 'high',
        invertState: false,
        viewId: 'v1',
      },
      {
        tagId: 't2',
        tagName: 'Fan',
        text: 'Alarm',
        level: 'high',
        invertState: true,
        viewId: '',
      },
    ])
  })
})
