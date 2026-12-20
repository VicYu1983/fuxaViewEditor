import { toSimplifiedChinese } from '../shared/chineseVariants'
import { isAutoFilledTag, type IndexedTag } from '../tags/index'

export const UNCLASSIFIED_VIEW_NAME = '未分類'
export const AUTO_VIEW_EMPTY_VIEW_NAME = 'MainView'

export interface AutoViewGroup {
  name: string
  keywords: string[]
}

/**
 * 專案固定的分類表。依列表順序決定優先順序；較特定或較重要的系統請放在前面
 * （例如「消防泵」同時含「消防」與「泵」，會歸入消防系統）。
 * 關鍵字一律以繁體顯示；比對時會同時接受繁體與簡體 Tag 名稱。
 */
export const DEFAULT_AUTO_VIEW_MAPPING: readonly AutoViewGroup[] = Object.freeze([
  {
    name: '消防系統',
    keywords: [
      '消防',
      'CO2',
      '一氧化碳',
      '排煙',
      '馬達',
      '泡沫',
      '火警',
      '滅火',
      '偵煙',
    ],
  },
  {
    name: '給排水系統',
    keywords: ['加壓', '撒水', '灑水', '採水', '泵', '污水', '汙水', '廢水', '水池', '水箱', '水位', '漏水'],
  },
  {
    name: '風機系統',
    keywords: ['風機', '排風', '進風', '導流', '空調', '風量'],
  },
  {
    name: '發電機系統',
    keywords: ['發電機', '電瓶', '油箱'],
  },
  {
    name: '電梯系統',
    keywords: ['電梯', '昇降', '升降'],
  },
  {
    name: '門禁求救',
    keywords: ['壓扣', '押扣', '安全門', '磁簧', '門禁', '紅外線', '入侵', '求救'],
  },
  {
    name: '通訊狀態',
    keywords: ['通訊', '離線'],
  },
  {
    name: '照明系統',
    keywords: ['照明', '燈'],
  },
])

export interface AutoViewClassificationGroup extends AutoViewGroup {
  tags: IndexedTag[]
}

export interface AutoViewAmbiguousTag {
  tag: IndexedTag
  groupNames: string[]
}

export interface AutoViewClassification {
  groups: AutoViewClassificationGroup[]
  unclassified: IndexedTag[]
  ambiguous: AutoViewAmbiguousTag[]
}

function normalizeKeywords(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const keywords = value
    .filter((keyword): keyword is string => typeof keyword === 'string')
    .map((keyword) => keyword.trim())
    .filter(Boolean)
  return [...new Set(keywords)]
}

const VOICE_BRIDGE_TAG_NAMES = new Set(['voiceon', 'voicemessage', 'voicerepeat'])

/** 一鍵配置不處理的系統 Tag：裝置連線狀態與語音告警橋接 Tag。 */
export function isAutoViewSystemTag(tag: IndexedTag): boolean {
  const name = tag.name.trim().toLocaleLowerCase()
  return Number(tag.record.sysType) === 1
    || name.endsWith('connection status')
    || VOICE_BRIDGE_TAG_NAMES.has(name)
}

/** 未勾選「包含自動補位 Tag」時，排除工具自動補位的點位；系統 Tag 一律排除。 */
export function filterAutoViewTags(
  tags: readonly IndexedTag[],
  includeAutoFilled: boolean,
): IndexedTag[] {
  return tags.filter((tag) => (
    !isAutoViewSystemTag(tag) && (includeAutoFilled || !isAutoFilledTag(tag))
  ))
}

/**
 * 依分類表順序比對 Tag 名稱；名稱包含任一關鍵字即命中。
 * 比對前將兩邊都轉為簡體，因此繁體與簡體名稱皆可命中。
 * 多組同時命中時歸入第一組，並記錄在 ambiguous 供預覽提示。
 */
export function classifyTagsForViews(
  tags: readonly IndexedTag[],
  groups: readonly AutoViewGroup[],
): AutoViewClassification {
  const definitions = groups.map((group) => {
    const keywords = normalizeKeywords(group.keywords)
    return {
      name: group.name.trim(),
      keywords,
      matchers: keywords.map((keyword) => (
        toSimplifiedChinese(keyword).toLocaleLowerCase()
      )),
    }
  })
  const classified = tags.map((tag) => {
    const name = toSimplifiedChinese(tag.name.trim()).toLocaleLowerCase()
    const matches = name
      ? definitions.flatMap((group, index) => (
        group.matchers.some((keyword) => name.includes(keyword)) ? [index] : []
      ))
      : []
    return { tag, matches }
  })
  const matchedGroup = classified.flatMap(({ tag, matches }) => (
    matches.length > 0 ? [{ tag, groupIndex: matches[0]! }] : []
  ))

  return {
    groups: definitions.map((group, index) => ({
      name: group.name,
      keywords: group.keywords,
      tags: matchedGroup.flatMap((entry) => entry.groupIndex === index ? [entry.tag] : []),
    })),
    unclassified: classified.flatMap(({ tag, matches }) => matches.length === 0 ? [tag] : []),
    ambiguous: classified.flatMap(({ tag, matches }) => (
      matches.length > 1
        ? [{ tag, groupNames: matches.map((index) => definitions[index]!.name) }]
        : []
    )),
  }
}
