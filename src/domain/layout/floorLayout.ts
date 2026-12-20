// Here, floor means a Tag group within one View, not a cross-View building floor.
import type { FloorGroupFrameSettings, GridSettings } from '../config/types'
import { isRecord } from '../shared/isRecord'
import { groupByFloor } from '../tags/floor'
import type { ComponentPlacement, LayoutComponent } from './gridLayout'
import { getSvgTextBounds, layoutComponents, measureSvgText } from './gridLayout'
import { DEFAULT_GRID } from './gridSettings'
import {
  DEFAULT_FLOOR_GROUP_FRAME,
  normalizeFloorGroupFrameSettings,
} from './floorGroupFrame'

export interface Bounds {
  x: number
  y: number
  width: number
  height: number
}

export interface CompanionShape {
  id?: string
  bounds?: Bounds
}

export interface FloorLayoutComponent extends LayoutComponent {
  tagId: string
  palette?: 'normal' | 'alarm'
  shapeId?: string
  label?: string
  seq?: number
  managed?: boolean
  originalBounds?: Bounds
  companions?: CompanionShape[]
}

export interface FloorTag {
  floor?: unknown
  type?: unknown
  memaddress?: unknown
  name?: unknown
  record?: Record<string, unknown>
}

export interface FloorLayoutEntry {
  component: FloorLayoutComponent
  placement: ComponentPlacement
}

export type FloorTagOffsets = Record<string, { dx: number; dy: number }>

function shiftPlacement(
  placement: ComponentPlacement,
  offset: { dx: number; dy: number } | undefined,
): ComponentPlacement {
  if (!offset) return placement
  const { shape, label } = placement
  return {
    ...placement,
    shape: { ...shape, x: shape.x + offset.dx, y: shape.y + offset.dy },
    label: { ...label, x: label.x + offset.dx, y: label.y + offset.dy },
  }
}

export interface FloorLayoutSection {
  floor: string
  title: string
  titleY: number
  x: number
  frame: Bounds
  entries: FloorLayoutEntry[]
}

export interface FloorLayoutResult {
  sections: FloorLayoutSection[]
  placements: FloorLayoutEntry[]
}

export interface ComponentFloorGroup {
  floor: string
  title: string
  items: FloorLayoutComponent[]
}

export function getCanvasWidth(profile: unknown): number {
  return isRecord(profile)
      && typeof profile.width === 'number'
      && Number.isFinite(profile.width)
      && profile.width > 0
    ? profile.width
    : 1024
}

export function getCanvasHeight(profile: unknown): number {
  return isRecord(profile)
      && typeof profile.height === 'number'
      && Number.isFinite(profile.height)
      && profile.height > 0
    ? profile.height
    : 768
}

function tagFor(
  tags: Map<string, FloorTag> | Record<string, FloorTag>,
  tagId: string,
): FloorTag | undefined {
  if (tags instanceof Map) return tags.get(tagId)
  return tags[tagId]
}

export function groupComponentsByFloor(
  components: readonly FloorLayoutComponent[],
  tags: Map<string, FloorTag> | Record<string, FloorTag>,
): ComponentFloorGroup[] {
  return groupByFloor(components, (component) => tagFor(tags, component.tagId)?.floor)
}

interface EdgeInsets {
  left: number
  top: number
  right: number
  bottom: number
}

function rectEdges(x: number, y: number, width: number, height: number): EdgeInsets {
  return { left: x, top: y, right: x + width, bottom: y + height }
}

function entryEdges(
  component: FloorLayoutComponent,
  placement: ComponentPlacement,
  fontSize: number,
): EdgeInsets[] {
  const { shape, label } = placement
  const originalBounds = component.managed === false ? component.originalBounds : undefined
  const companionEdges = originalBounds
    ? (component.companions ?? []).flatMap((companion) => {
      if (!companion.bounds) return []
      const dx = shape.x - originalBounds.x
      const dy = shape.y - originalBounds.y
      return [rectEdges(
        companion.bounds.x + dx,
        companion.bounds.y + dy,
        companion.bounds.width,
        companion.bounds.height,
      )]
    })
    : []
  const labelBounds = getSvgTextBounds(component.label, label.x, label.y, label.anchor, fontSize)
  return [
    rectEdges(shape.x, shape.y, shape.width, shape.height),
    ...companionEdges,
    { left: labelBounds.left, top: labelBounds.top, right: labelBounds.right, bottom: labelBounds.bottom },
  ]
}

function computeSectionBounds(
  title: string,
  entries: readonly FloorLayoutEntry[],
  titleY: number,
  titleFontSize: number,
  grid: GridSettings,
): Bounds {
  const originX = Number(grid.originX) || 0
  const initial: EdgeInsets = {
    left: originX,
    top: titleY - titleFontSize * 0.8,
    right: originX + measureSvgText(title, titleFontSize),
    bottom: titleY + titleFontSize * 0.2,
  }
  const edges = entries
    .flatMap(({ component, placement }) => entryEdges(component, placement, titleFontSize))
    .reduce<EdgeInsets>((acc, rect) => ({
      left: Math.min(acc.left, rect.left),
      top: Math.min(acc.top, rect.top),
      right: Math.max(acc.right, rect.right),
      bottom: Math.max(acc.bottom, rect.bottom),
    }), initial)
  return {
    x: edges.left,
    y: edges.top,
    width: edges.right - edges.left,
    height: edges.bottom - edges.top,
  }
}

export function layoutFloorComponents(
  components: readonly FloorLayoutComponent[],
  settings: Partial<GridSettings>,
  tags: Map<string, FloorTag> | Record<string, FloorTag>,
  frameSettings: Partial<FloorGroupFrameSettings> = DEFAULT_FLOOR_GROUP_FRAME,
  canvasWidth = 1024,
  tagOffsets: FloorTagOffsets = {},
): FloorLayoutResult {
  const grid = { ...DEFAULT_GRID, ...settings }
  const frame = normalizeFloorGroupFrameSettings(frameSettings)
  const sectionGap = Math.max(0, Number(grid.gapY) || 0)
  const titleFontSize = Math.max(8, Number(grid.labelFontSize) || DEFAULT_GRID.labelFontSize)
  const originX = Number(grid.originX) || 0
  const safeCanvasWidth = Number.isFinite(canvasWidth) && canvasWidth > 0
    ? canvasWidth
    : 1024
  const horizontalInset = Math.min(10, safeCanvasWidth / 2)

  const layoutState = groupComponentsByFloor(components, tags).reduce<{
    sections: FloorLayoutSection[]
    nextTitleY: number
  }>((state, group) => {
    const titleY = state.nextTitleY + titleFontSize
    const sectionGrid = {
      ...grid,
      originY: titleY + sectionGap + titleFontSize + Number(grid.labelOffset || 0),
    }
    const sectionPlacements = layoutComponents(group.items, sectionGrid)
    const entries = group.items.map((component, index) => {
      const placement = sectionPlacements[index]
      if (!placement) {
        throw new Error(`無法計算樓層「${group.title}」中元件「${component.key}」的位置。`)
      }
      return { component, placement: shiftPlacement(placement, tagOffsets[component.tagId]) }
    })
    const bounds = computeSectionBounds(group.title, entries, titleY, titleFontSize, grid)
    const sectionFrame: Bounds = {
      x: horizontalInset,
      y: bounds.y - frame.padding,
      width: safeCanvasWidth - horizontalInset * 2,
      height: bounds.height + frame.padding * 2,
    }
    const section: FloorLayoutSection = {
      floor: group.floor,
      title: group.title,
      titleY,
      x: originX,
      frame: sectionFrame,
      entries,
    }
    return {
      sections: [...state.sections, section],
      nextTitleY: sectionFrame.y + sectionFrame.height + sectionGap + frame.padding,
    }
  }, { sections: [], nextTitleY: Number(grid.originY) || 0 })

  return {
    sections: layoutState.sections,
    placements: layoutState.sections.flatMap((section) => section.entries),
  }
}
