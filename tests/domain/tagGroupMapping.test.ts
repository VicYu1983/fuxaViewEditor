import { describe, expect, it } from 'vitest'
import {
  buildTagGroupAssignments,
  DEFAULT_TAG_GROUP_MAPPING,
  inferTagGroup,
} from '../../src/domain/tags/groupMapping'

describe('inferTagGroup', () => {
  it('groups by device names instead of floor prefixes', () => {
    expect(inferTagGroup('B4F導流風機1運轉')).toBe('導流風機')
    expect(inferTagGroup('R3F水箱蓋(NC)')).toBe('水箱蓋')
    expect(inferTagGroup('B4F排風機過載')).toBe('排風機')
    expect(inferTagGroup('B4F進風機啟動')).toBe('進風機')
    expect(inferTagGroup('2F排煙機運轉')).toBe('排煙機')
    expect(inferTagGroup('B4F消防泵運轉')).toBe('水泵')
  })

  it('still recognizes safety-door and rescue names', () => {
    expect(inferTagGroup('B4F安全門(NC)')).toBe('安全門')
    expect(inferTagGroup('B1F安全门')).toBe('安全門')
    expect(inferTagGroup('B4F梯救1')).toBe('求救')
    expect(inferTagGroup('R1F屋頂平台求救2')).toBe('求救')
  })

  it('returns an empty string for names without a configured device', () => {
    expect(inferTagGroup('B4F出車防火捲門(NC)')).toBe('')
    expect(inferTagGroup('補位_52')).toBe('')
    expect(inferTagGroup('voiceOn')).toBe('')
  })

  it('supports a custom static mapping', () => {
    expect(inferTagGroup('B4F排風機運轉', [
      { name: '風機', keywords: ['排風機'] },
    ])).toBe('風機')
    expect(DEFAULT_TAG_GROUP_MAPPING.map((group) => group.name)).toContain('水箱蓋')
  })
})

describe('buildTagGroupAssignments', () => {
  it('groups inferred tags and skips unchanged or unmatched ones', () => {
    expect(buildTagGroupAssignments([
      { id: 'a1', name: 'B1F排風機運轉', floor: '' },
      { id: 'a2', name: 'B1F排風機過載', floor: '排風機' },
      { id: 'a3', name: 'B1F安全門(NC)', floor: 'B1F' },
      { id: 'a4', name: '補位_52', floor: '' },
    ])).toEqual([
      { value: '排風機', tagIds: ['a1'] },
      { value: '安全門', tagIds: ['a3'] },
    ])
  })
})
