import type { FuxaConfig } from '../config/types'
import { isRecord } from '../config/validateFuxaConfig'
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

export function updateAllViewSizes(
  source: FuxaConfig,
  size: ViewSize,
  Parser: SvgParserConstructor,
  serialize: (doc: XMLDocument) => string,
): UpdateViewSizesResult {
  const width = requireDimension(size.width, 'View 寬度')
  const height = requireDimension(size.height, 'View 高度')
  const viewBox = `0 0 ${width} ${height}`
  let changed = false

  for (const view of source.hmi.views) {
    if (!isRecord(view)) continue
    const profile = isRecord(view.profile) ? view.profile : undefined
    if (profile?.width !== width || profile?.height !== height) changed = true
    if (typeof view.svgcontent !== 'string' || !view.svgcontent.trim()) continue

    let doc: XMLDocument
    try {
      doc = parseSvg(view.svgcontent, Parser)
    } catch (error) {
      const detail = getErrorMessage(error)
      const name = typeof view.name === 'string' && view.name ? view.name : String(view.id || '未知 View')
      throw new Error(`無法更新 View「${name}」的尺寸：${detail}`, { cause: error })
    }
    const root = doc.documentElement
    if (root.getAttribute('width') !== String(width)
        || root.getAttribute('height') !== String(height)
        || root.getAttribute('viewBox') !== viewBox) {
      changed = true
    }
  }

  if (!changed) return { config: source, changed: false }

  const config = structuredClone(source)
  for (const view of config.hmi.views) {
    if (!isRecord(view)) continue
    const profile = isRecord(view.profile) ? view.profile : {}
    view.profile = { ...profile, width, height }
    if (typeof view.svgcontent !== 'string' || !view.svgcontent.trim()) continue

    const doc = parseSvg(view.svgcontent, Parser)
    const root = doc.documentElement
    let svgChanged = false
    if (root.getAttribute('width') !== String(width)) {
      root.setAttribute('width', String(width))
      svgChanged = true
    }
    if (root.getAttribute('height') !== String(height)) {
      root.setAttribute('height', String(height))
      svgChanged = true
    }
    if (root.getAttribute('viewBox') !== viewBox) {
      root.setAttribute('viewBox', viewBox)
      svgChanged = true
    }
    if (svgChanged) view.svgcontent = serialize(doc)
  }
  return { config, changed: true }
}
