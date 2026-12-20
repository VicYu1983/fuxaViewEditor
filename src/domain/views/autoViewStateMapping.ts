import { toSimplifiedChinese } from '../shared/chineseVariants'

export interface AutoViewStateGroup {
  state: string
  keywords: string[]
}

/**
 * 由 Tag 名稱結尾判斷狀態。關鍵字會依長度由長到短比對，
 * 因此「超高液位」會優先於「高水位」。
 */
export const DEFAULT_AUTO_STATE_MAPPING: readonly AutoViewStateGroup[] = Object.freeze([
  {
    state: '運轉',
    keywords: ['運轉', '運行', '啟動', '開啟'],
  },
  {
    state: '異常',
    keywords: ['過載', '故障', '異常', '告警', '警報', '火警', '洩漏', '入侵', '離線', '低油位', '壓扣'],
  },
  {
    state: '停止',
    keywords: ['停止', '關閉'],
  },
  {
    state: '水位過高',
    keywords: ['超高液位', '超高水位', '高水位', '滿水'],
  },
  {
    state: '水位過低',
    keywords: ['低水位', '缺水'],
  },
])

const NORMALLY_CLOSED_PATTERN = /\s*(?:\(\s*NC\s*\)|\bNC\b)\s*$/i

function normalizeKeywords(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const keywords = value
    .filter((keyword): keyword is string => typeof keyword === 'string')
    .map((keyword) => keyword.trim())
    .filter(Boolean)
  return [...new Set(keywords)]
}

export interface TagStateMatch {
  /** 去掉狀態關鍵字與 (NC) 後的設備名稱。 */
  base: string
  state?: string
  normallyClosed: boolean
}

export interface StateMatcher {
  state: string
  normalizedKeywords: string[]
}

export function buildStateMatchers(groups: readonly AutoViewStateGroup[]): StateMatcher[] {
  return groups.flatMap((group) => {
    const state = group.state.trim()
    if (!state) return []
    const keywords = normalizeKeywords(group.keywords)
    if (keywords.length === 0) return []
    return [{
      state,
      normalizedKeywords: keywords
        .map((keyword) => toSimplifiedChinese(keyword).toLocaleLowerCase())
        .sort((left, right) => right.length - left.length),
    }]
  })
}

/**
 * 由名稱結尾取出狀態；狀態比對不分大小寫，且繁簡寫法皆可命中。
 * `(NC)` 或結尾的 `NC` 會標記為 normallyClosed，不視為狀態。
 */
export function parseTagState(
  name: string,
  groups: readonly AutoViewStateGroup[],
  matchers: readonly StateMatcher[] = buildStateMatchers(groups),
): TagStateMatch {
  const withoutNc = name.replace(NORMALLY_CLOSED_PATTERN, '').trim()
  const normallyClosed = withoutNc.length !== name.trim().length
  const lower = toSimplifiedChinese(withoutNc).toLocaleLowerCase()
  const matched = matchers.reduce<{ state: string; keyword: string } | undefined>(
    (best, matcher) => matcher.normalizedKeywords.reduce<{ state: string; keyword: string } | undefined>(
      (current, keyword) => (
        keyword.length > (current?.keyword.length ?? 0) && lower.endsWith(keyword)
          ? { state: matcher.state, keyword }
          : current
      ),
      best,
    ),
    undefined,
  )

  const rawBase = matched
    ? withoutNc.slice(0, withoutNc.length - matched.keyword.length)
    : withoutNc
  return {
    base: rawBase.replace(/[\s_\-/]+$/, '').trim(),
    ...(matched === undefined ? {} : { state: matched.state }),
    normallyClosed,
  }
}

export function isNormallyClosedName(name: string): boolean {
  return NORMALLY_CLOSED_PATTERN.test(name)
}
