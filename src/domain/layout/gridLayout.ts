import type { GridSettings } from '../config/types'
import { DEFAULT_GRID, ICON_SCALE_MAX, ICON_SCALE_MIN } from './gridSettings'

export interface LayoutComponent {
  key: string
  template?: string
  layoutWidth?: number
  layoutHeight?: number
}

export interface ShapePlacement {
  x: number
  y: number
  width: number
  height: number
}

export interface LabelPlacement {
  x: number
  y: number
  anchor: 'start' | 'middle' | 'end'
}

export interface ComponentPlacement {
  key: string
  shape: ShapePlacement
  label: LabelPlacement
}

const RECT_SIZE = { width: 40, height: 40 }
const CYLINDER_SIZE = { width: 60, height: 64 }
const SWITCH_SIZE = { width: 50, height: 28 }

function positiveDimension(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? value
    : fallback
}

function prefixSums(values: readonly number[], gap: number): number[] {
  return values.reduce<number[]>(
    (sums, value) => [...sums, (sums[sums.length - 1] ?? 0) + value + gap],
    [0],
  )
}

export function layoutComponents(
  components: readonly LayoutComponent[],
  settings: Partial<GridSettings>,
): ComponentPlacement[] {
  const grid = { ...DEFAULT_GRID, ...settings }
  const columns = Math.max(1, Math.floor(Number(grid.columns) || 1))
  const gapX = Math.max(0, Number(grid.gapX) || 0)
  const gapY = Math.max(0, Number(grid.gapY) || 0)
  const labelOffset = Math.max(0, Number(grid.labelOffset) || 0)
  const fontSize = Math.max(8, Number(grid.labelFontSize) || DEFAULT_GRID.labelFontSize)
  const iconScale = Math.min(
    ICON_SCALE_MAX,
    Math.max(ICON_SCALE_MIN, Number(grid.iconScale) || DEFAULT_GRID.iconScale),
  ) / 100
  const rows = Math.ceil(components.length / columns)
  const sizes = components.map((component) => {
    const standard = component.template === 'cylinder'
      ? CYLINDER_SIZE
      : component.template === 'switch' ? SWITCH_SIZE : RECT_SIZE
    return {
      width: positiveDimension(component.layoutWidth, standard.width * iconScale),
      height: positiveDimension(component.layoutHeight, standard.height * iconScale),
    }
  })
  const columnWidths = Array.from({ length: columns }, (_, column) =>
    sizes.reduce((maximum, size, index) => (
      index % columns === column ? Math.max(maximum, size.width) : maximum
    ), 0))
  const rowHeights = Array.from({ length: rows }, (_, row) =>
    sizes.reduce((maximum, size, index) => (
      Math.floor(index / columns) === row
        ? Math.max(maximum, size.height + fontSize + labelOffset)
        : maximum
    ), 0))
  const columnOffsets = prefixSums(columnWidths, gapX)
  const rowOffsets = prefixSums(rowHeights, gapY)

  return components.map((component, index) => {
    const size = sizes[index]
    if (!size) throw new Error(`無法計算元件 ${component.key} 的 Grid 位置。`)

    const column = index % columns
    const row = Math.floor(index / columns)
    const cellX = Number(grid.originX) + (columnOffsets[column] ?? 0)
    const cellY = Number(grid.originY) + (rowOffsets[row] ?? 0)
    const shape = { x: cellX, y: cellY, width: size.width, height: size.height }
    const centerX = cellX + size.width / 2
    const centerY = cellY + size.height / 2
    let label: LabelPlacement

    switch (grid.labelPosition) {
      case 'below':
        label = {
          x: centerX,
          y: cellY + size.height + labelOffset + fontSize,
          anchor: 'middle',
        }
        break
      case 'left':
        label = { x: cellX - labelOffset, y: centerY + fontSize * 0.35, anchor: 'end' }
        break
      case 'right':
        label = {
          x: cellX + size.width + labelOffset,
          y: centerY + fontSize * 0.35,
          anchor: 'start',
        }
        break
      case 'above':
      default:
        label = { x: centerX, y: cellY - labelOffset, anchor: 'middle' }
    }

    return { key: component.key, shape, label }
  })
}

export function measureSvgText(text: unknown, fontSize: number): number {
  return Array.from(String(text || '')).reduce(
    (width, character) => width + fontSize * ((character.codePointAt(0) ?? 0) > 0x2e80 ? 1 : 0.6),
    0,
  )
}

export interface SvgTextBounds {
  left: number
  right: number
  top: number
  bottom: number
}

export function getSvgTextBounds(
  text: unknown,
  x: number,
  y: number,
  anchor: LabelPlacement['anchor'],
  fontSize: number,
): SvgTextBounds {
  const width = measureSvgText(text, fontSize)
  const left = anchor === 'middle' ? x - width / 2 : anchor === 'end' ? x - width : x
  return {
    left,
    right: left + width,
    top: y - fontSize * 0.8,
    bottom: y + fontSize * 0.2,
  }
}

// 平面圖 View 的 Tag 標籤底框，用來隔開底圖線條；預覽與匯出共用同一組幾何。
export const LABEL_BACKGROUND_PADDING = { x: 4, y: 2 } as const

export interface LabelBackgroundBounds {
  x: number
  y: number
  width: number
  height: number
}

export function getLabelBackgroundBounds(
  text: unknown,
  x: number,
  y: number,
  anchor: LabelPlacement['anchor'],
  fontSize: number,
): LabelBackgroundBounds {
  const bounds = getSvgTextBounds(text, x, y, anchor, fontSize)
  return {
    x: bounds.left - LABEL_BACKGROUND_PADDING.x,
    y: bounds.top - LABEL_BACKGROUND_PADDING.y,
    width: bounds.right - bounds.left + LABEL_BACKGROUND_PADDING.x * 2,
    height: bounds.bottom - bounds.top + LABEL_BACKGROUND_PADDING.y * 2,
  }
}
