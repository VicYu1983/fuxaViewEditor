import { describe, expect, it } from 'vitest'
import type { ExportViewModel } from '../../../src/domain/config/prepareFuxaConfigExport'
import type { IndexedTag } from '../../../src/domain/tags/index'
import { collectUsedTagIds, filterAddableTags } from '../../../src/domain/tags/batchAdd'

function tag(id: string, name: string, overrides: Partial<IndexedTag> = {}): IndexedTag {
  return {
    id,
    name,
    type: 'Bool',
    memaddress: '000000',
    deviceId: 'dev',
    deviceName: 'DevA',
    floor: '',
    record: {},
    ...overrides,
  } as unknown as IndexedTag
}

describe('collectUsedTagIds', () => {
  it('collects tagId and multi-state binding ids across models', () => {
    const models = new Map([
      ['v1', {
        components: [
          { key: 'a', tagId: 't1', multiStateBindings: [{ tagId: 't2' }, { tagId: '' }] },
          { key: 'b', multiStateBindings: [{ tagId: 't3' }] },
        ],
      }],
    ]) as unknown as ReadonlyMap<string, ExportViewModel>

    expect([...collectUsedTagIds(models)]).toEqual(['t1', 't2', 't3'])
  })
})

describe('filterAddableTags', () => {
  const tags = [
    tag('t1', 'PumpRun'),
    tag('t2', 'FanAlarm', { deviceName: 'DevB', floor: '2F' }),
  ]

  it('filters unused tags and matches the query on any field', () => {
    const usedTagIds = new Set(['t1'])
    expect(filterAddableTags(tags, { usedTagIds, onlyUnused: true, query: '' }))
      .toEqual([tags[1]])
    expect(filterAddableTags(tags, { usedTagIds: new Set(), onlyUnused: false, query: 'pump' }))
      .toEqual([tags[0]])
    expect(filterAddableTags(tags, { usedTagIds: new Set(), onlyUnused: false, query: '2f' }))
      .toEqual([tags[1]])
  })
})
