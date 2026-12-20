import type { FuxaConfig } from '../config/types'
import { isRecord } from '../shared/isRecord'
import { getErrorMessage } from '../shared/getErrorMessage'
import { parseSvg } from '../svg/parseSvg'
import type { SvgParserConstructor } from '../svg/parseSvg'

export const DEFAULT_VIEW_WIDTH = 1680
export const DEFAULT_VIEW_HEIGHT = 1050

export interface ViewSize {
  width: number
  height: number
}

export interface UpdateViewSizesResult {
  config: FuxaConfig
  changed: boolean
}

function normalizeDimension(value: unknown, fallback: number): number {
  return typeof value === 'number'
      && Number.isFinite(value)
      && value > 0
    ? Math.round(value)
    : fallback
}

export function getViewSize(profile: unknown): ViewSize {
  const record = isRecord(profile) ? profile : {}
  return {
    width: normalizeDimension(record.width, DEFAULT_VIEW_WIDTH),
    height: normalizeDimension(record.height, DEFAULT_VIEW_HEIGHT),
  }
}

function requireDimension(value: number, label: string): number {
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${label}必須大於 0。`)
  }
  return Math.round(value)
}

function parseViewSize(
  view: unknown,
  width: number,
  height: number,
  viewBox: string,
  Parser: SvgParserConstructor,
): {
  profileChanged: boolean
  doc?: XMLDocument
  svgChanged: boolean
} {
  if (!isRecord(view)) return { profileChanged: false, svgChanged: false }
  const profile = isRecord(view.profile) ? view.profile : undefined
  const profileChanged = profile?.width !== width || profile?.height !== height
  if (typeof view.svgcontent !== 'string' || !view.svgcontent.trim()) {
    return { profileChanged, svgChanged: false }
  }

  let doc: XMLDocument
  try {
    doc = parseSvg(view.svgcontent, Parser)
  } catch (error) {
    const detail = getErrorMessage(error)
    const name = typeof view.name === 'string' && view.name ? view.name : String(view.id || '未知 View')
    throw new Error(`無法更新 View「${name}」的尺寸：${detail}`, { cause: error })
  }
  const root = doc.documentElement
  const svgChanged = root.getAttribute('width') !== String(width)
    || root.getAttribute('height') !== String(height)
    || root.getAttribute('viewBox') !== viewBox
  return { profileChanged, doc, svgChanged }
}

export function updateAllViewSizes(
  source: FuxaConfig,
  size: ViewSize,
  Parser: SvgParserConstructor,
  serialize: (doc: XMLDocument) => string,
): UpdateViewSizesResult {
  const width = requireDimension(size.width, 'View 寬度')
  const height = requireDimension(size.height, 'View 高度')
  const viewBox = `0 0 ${width} ${height}`
  const plans = source.hmi.views.map((view) =>
    parseViewSize(view, width, height, viewBox, Parser))
  if (!plans.some((plan) => plan.profileChanged || plan.svgChanged)) {
    return { config: source, changed: false }
  }

  const config = structuredClone(source)
  config.hmi.views.forEach((view, index) => {
    const plan = plans[index]
    if (!isRecord(view) || !plan || (!plan.profileChanged && !plan.svgChanged)) return
    const profile = isRecord(view.profile) ? view.profile : {}
    view.profile = { ...profile, width, height }
    if (!plan.svgChanged || !plan.doc) return
    const root = plan.doc.documentElement
    if (root.getAttribute('width') !== String(width)) root.setAttribute('width', String(width))
    if (root.getAttribute('height') !== String(height)) root.setAttribute('height', String(height))
    if (root.getAttribute('viewBox') !== viewBox) root.setAttribute('viewBox', viewBox)
    view.svgcontent = serialize(plan.doc)
  })
  return { config, changed: true }
}
