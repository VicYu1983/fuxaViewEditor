import { toSimplifiedChinese } from '../shared/chineseVariants'

export interface TagGroupMappingGroup {
  name: string
  keywords: readonly string[]
}

export interface TagGroupInferenceSource {
  id: string
  name: string
  floor: string
}

export interface InferredTagGroup {
  tagIds: string[]
  value: string
}

/**
 * 專案固定的群組對應表，依 Tag 名稱中的設備名稱分類。
 * 較特定的名稱放在前面；比對時會同時接受繁體與簡體寫法。
 * 未命中任何設備名稱的 Tag 不自動變更群組。
 */
export const DEFAULT_TAG_GROUP_MAPPING: readonly TagGroupMappingGroup[] = Object.freeze([
  {
    name: '導流風機',
    keywords: ['導流風機'],
  },
  {
    name: '排煙機',
    keywords: ['排煙機'],
  },
  {
    name: '排風機',
    keywords: ['排風機', '排風'],
  },
  {
    name: '進風機',
    keywords: ['進風機', '進風'],
  },
  {
    name: '鼓風機',
    keywords: ['鼓風機'],
  },
  {
    name: '水箱蓋',
    keywords: ['水箱蓋'],
  },
  {
    name: '水箱',
    keywords: ['水箱'],
  },
  {
    name: '水池',
    keywords: ['水池'],
  },
  {
    name: '水泵',
    keywords: ['水泵', '泵'],
  },
  {
    name: '發電機',
    keywords: ['發電機'],
  },
  {
    name: '電梯',
    keywords: ['電梯'],
  },
  {
    name: '安全門',
    keywords: ['安全門'],
  },
  {
    name: '求救',
    keywords: ['求救', '梯救', 'SOS'],
  },
  {
    name: '一氧化碳',
    keywords: ['一氧化碳', 'CO2'],
  },
  {
    name: '照明',
    keywords: ['照明', '燈'],
  },
  {
    name: '紅外線',
    keywords: ['紅外線'],
  },
  {
    name: '磁簧',
    keywords: ['磁簧'],
  },
  {
    name: '壓扣',
    keywords: ['壓扣', '押扣'],
  },
  {
    name: '通訊',
    keywords: ['通訊', '離線'],
  },
])

interface NormalizedTagGroupMappingGroup {
  name: string
  keywords: readonly string[]
}

/** 預先去除群組名稱空白並將關鍵字正規化，供多次推測重複使用。 */
export function normalizeTagGroupMapping(
  mapping: readonly TagGroupMappingGroup[],
): NormalizedTagGroupMappingGroup[] {
  return mapping.flatMap((group) => {
    const name = group.name.trim()
    if (!name) return []
    const keywords = group.keywords
      .map((keyword) => toSimplifiedChinese(keyword.trim()).toLocaleLowerCase())
      .filter(Boolean)
    return [{ name, keywords }]
  })
}

function inferNormalizedTagGroup(
  name: string,
  mapping: readonly NormalizedTagGroupMappingGroup[],
): string {
  const normalizedName = toSimplifiedChinese(name.trim()).toLocaleLowerCase()
  return mapping.find((group) => (
    group.keywords.some((keyword) => normalizedName.includes(keyword))
  ))?.name ?? ''
}

/**
 * 依靜態對應表推測 Tag 群組。
 * 回傳空字串代表無法自動判斷，呼叫端應保留原本的群組。
 */
export function inferTagGroup(
  name: string,
  mapping: readonly TagGroupMappingGroup[] = DEFAULT_TAG_GROUP_MAPPING,
): string {
  return inferNormalizedTagGroup(name, normalizeTagGroupMapping(mapping))
}

/**
 * 依 Tag 名稱推測群組並彙整為批次賦值；已在目標群組的 Tag 不列入。
 */
export function buildTagGroupAssignments(
  tags: readonly TagGroupInferenceSource[],
  mapping: readonly TagGroupMappingGroup[] = DEFAULT_TAG_GROUP_MAPPING,
): InferredTagGroup[] {
  const normalizedMapping = normalizeTagGroupMapping(mapping)
  const assignments = tags.reduce<Map<string, string[]>>((grouped, tag) => {
    const group = inferNormalizedTagGroup(tag.name, normalizedMapping)
    if (!group || group === tag.floor) return grouped
    grouped.set(group, [...(grouped.get(group) ?? []), tag.id])
    return grouped
  }, new Map())
  return [...assignments].map(([value, tagIds]) => ({ tagIds, value }))
}
