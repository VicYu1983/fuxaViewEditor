import { describe, expect, it } from 'vitest'
import {
  AUTO_FILLED_TAG_DESCRIPTION,
  type IndexedTag,
} from '../../src/domain/tags/index'
import {
  classifyTagsForViews,
  DEFAULT_AUTO_VIEW_MAPPING,
  filterAutoViewTags,
} from '../../src/domain/views/autoViewMapping'

function makeTag(id: string, name: string, description?: string): IndexedTag {
  return {
    id,
    name,
    type: 'Bool',
    memaddress: '100',
    deviceId: 'dev-1',
    deviceName: 'DevA',
    floor: '',
    record: description ? { description } : {},
  }
}

describe('filterAutoViewTags', () => {
  it('excludes auto-filled tags unless requested', () => {
    const tags = [
      makeTag('t1', '消防泵'),
      makeTag('t2', '自動補位', AUTO_FILLED_TAG_DESCRIPTION),
    ]

    expect(filterAutoViewTags(tags, false).map((tag) => tag.id)).toEqual(['t1'])
    expect(filterAutoViewTags(tags, true).map((tag) => tag.id)).toEqual(['t1', 't2'])
  })

  it('always excludes connection status and voice bridge tags', () => {
    const statusBySysType = makeTag('status1', '創立特翻譯 Connection Status')
    statusBySysType.record.sysType = 1
    const tags = [
      makeTag('t1', '消防泵'),
      statusBySysType,
      makeTag('status2', 'OldDev Connection Status'),
      makeTag('voiceOn', 'voiceOn'),
      makeTag('voiceMessage', 'voiceMessage'),
      makeTag('voiceRepeat', 'voiceRepeat'),
    ]

    expect(filterAutoViewTags(tags, false).map((tag) => tag.id)).toEqual(['t1'])
    expect(filterAutoViewTags(tags, true).map((tag) => tag.id)).toEqual(['t1'])
  })
})

describe('classifyTagsForViews', () => {
  it('matches by containment, ignores case, and keeps mapping order as priority', () => {
    const tags = [
      makeTag('t1', 'B1F消防泵運轉'),
      makeTag('t2', 'CO2偵測器'),
      makeTag('t3', 'B1F泵浦運轉'),
      makeTag('t4', '一般點位'),
    ]
    const result = classifyTagsForViews(tags, [
      { name: '消防系統', keywords: ['消防', 'co2'] },
      { name: '泵浦系統', keywords: ['泵'] },
    ])

    expect(result.groups.map((group) => ({
      name: group.name,
      tags: group.tags.map((tag) => tag.id),
    }))).toEqual([
      { name: '消防系統', tags: ['t1', 't2'] },
      { name: '泵浦系統', tags: ['t3'] },
    ])
    expect(result.unclassified.map((tag) => tag.id)).toEqual(['t4'])
    expect(result.ambiguous).toEqual([
      { tag: tags[0], groupNames: ['消防系統', '泵浦系統'] },
    ])
  })

  it('classifies common project tag names with the default mapping', () => {
    const tags = [
      makeTag('t1', 'B1F消防泵運轉'),
      makeTag('t2', 'B4F排風機啟動'),
      makeTag('t3', 'R3F安全門(NC)'),
      makeTag('t5', 'R2F電梯機房溫度'),
      makeTag('t6', 'B4F廢水泵1運轉'),
      makeTag('t7', 'R3F水箱蓋(NC)'),
      makeTag('t8', 'B1F殘障廁所押扣'),
      makeTag('t9', '電瓶低電壓'),
      makeTag('t10', '油箱低油位'),
    ]

    const result = classifyTagsForViews(tags, DEFAULT_AUTO_VIEW_MAPPING)
    const tagsByGroup = Object.fromEntries(
      result.groups.map((group) => [group.name, group.tags.map((tag) => tag.id)]),
    )

    expect(tagsByGroup).toMatchObject({
      消防系統: ['t1'],
      給排水系統: ['t6', 't7'],
      風機系統: ['t2'],
      電梯系統: ['t5'],
      門禁求救: ['t3', 't8'],
      發電機系統: ['t9', 't10'],
    })
    expect(result.unclassified).toEqual([])
  })

  it('classifies simplified tag names with the default mapping', () => {
    const tags = [
      makeTag('t1', 'B1F发电机油箱低油位'),
      makeTag('t2', 'R2F电梯机房温度'),
      makeTag('t3', 'R3F安全门磁簧'),
      makeTag('t4', 'B1F通讯中断'),
      makeTag('t5', 'B1F照明灯'),
      makeTag('t6', 'B4F排风机启动'),
      makeTag('t7', 'B1F消防泵运转'),
      makeTag('t8', 'B1F废水泵启动'),
    ]

    const result = classifyTagsForViews(tags, DEFAULT_AUTO_VIEW_MAPPING)
    const tagsByGroup = Object.fromEntries(
      result.groups.map((group) => [group.name, group.tags.map((tag) => tag.id)]),
    )

    expect(tagsByGroup).toMatchObject({
      消防系統: ['t7'],
      給排水系統: ['t8'],
      風機系統: ['t6'],
      發電機系統: ['t1'],
      電梯系統: ['t2'],
      門禁求救: ['t3'],
      通訊狀態: ['t4'],
      照明系統: ['t5'],
    })
    expect(result.unclassified).toEqual([])
  })

  it('sends tags without a name to unclassified', () => {
    const result = classifyTagsForViews(
      [makeTag('t1', '   ')],
      [{ name: '消防系統', keywords: ['消防'] }],
    )

    expect(result.groups[0]?.tags).toEqual([])
    expect(result.unclassified.map((tag) => tag.id)).toEqual(['t1'])
  })
})
