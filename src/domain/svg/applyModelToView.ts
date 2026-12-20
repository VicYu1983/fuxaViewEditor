import type { FloorGroupFrameSettings, GridSettings } from '../config/types'
import type { FloorTag, FloorLayoutComponent } from '../layout/floorLayout'
import { getCanvasHeight, getCanvasWidth } from '../layout/floorLayout';
import { layoutFloorViewComponents } from '../layout/floorPlanViews'
import type { FloorPlanTagOffsets } from '../layout/floorPlanViews'
import { applyExistingTagLayout } from './applyExistingTagLayout'
import { buildComponentEntries } from './buildComponentEntries'
import { buildComponentNodes, labelBackgroundId } from './buildComponentNodes'
import type {
  IconAssetResolver,
  SvgComponent,
  SvgIdAllocator,
} from './buildComponentNodes'
import { buildFloorArtifactNodes } from './buildFloorArtifactNodes'
import { cleanupInactiveFloorArtifacts } from './cleanupInactiveFloorArtifacts'
import { buildFloorPlanNode } from './buildFloorPlanNode'
import { ensureXlinkNamespace } from './ensureXlinkNamespace'
import { findSvgLayer } from './findSvgLayer'
import { insertFloorFrame } from './insertFloorFrame'
import { parseSvg } from './parseSvg'
import { floorKey } from './floorArtifactKeys'
import type { SvgParserConstructor } from './parseSvg'
import { removeManagedFromView } from './removeManagedFromView'
import type { MultiStateBinding } from './readManagedComponents'
import type { FloorPlanImage } from '../floorPlans/floorPlanLibrary'

export interface ApplyModelComponent extends FloorLayoutComponent {
  template?: string
  iconId?: string
  normalIconId?: string
  alarmIconId?: string
  alarmShapeId?: string
  invertIconState?: boolean
  multiIconSetId?: string
  multiStateBindings?: MultiStateBinding[]
  palette?: SvgComponent['palette']
  labelId?: string
  shapeInnerIds?: Array<string | null>
}

export interface ApplyModelView {
  id: string
  name?: string
  profile?: unknown
  svgcontent: string
  items: Record<string, unknown>
}

export interface ApplyModel {
  components: ApplyModelComponent[]
  originalComponents?: ApplyModelComponent[]
  grid: GridSettings
  floorPlan?: boolean
  floorPlanTagOffsets?: FloorPlanTagOffsets
  floorTitles: Record<string, string>
  floorTitleIds: Record<string, string[]>
  floorFrames: Record<string, string>
  floorFrameIds: Record<string, string[]>
  floorFrameShapeIds: Record<string, string>
  originalFloorTitleIds?: Record<string, string[]>
  originalFloorFrameIds?: Record<string, string[]>
}

export interface ApplyModelToViewOptions {
  Parser: SvgParserConstructor
  serialize: (doc: XMLDocument) => string
  allocateId: SvgIdAllocator
  resolveIcon: IconAssetResolver
  tags: Map<string, FloorTag> | Record<string, FloorTag>
  floorGroupFrame: FloorGroupFrameSettings
  /** 平面圖底圖（來自平面圖庫）；只在 floorPlan View 中套用。 */
  floorPlanImage?: FloorPlanImage
}

function isManagedComponent(
  component: FloorLayoutComponent,
): component is FloorLayoutComponent & SvgComponent {
  return component.managed !== false
    && typeof component.seq === 'number'
    && typeof component.shapeId === 'string'
    && 'labelId' in component
    && typeof component.labelId === 'string'
    && 'shapeInnerIds' in component
    && Array.isArray(component.shapeInnerIds)
    && (component.template === 'rect'
      || component.template === 'cylinder'
      || component.template === 'switch'
      || component.template === 'icon'
      || component.template === 'icon-pair'
      || component.template === 'icon-multi')
    && (component.template !== 'icon-multi'
      || ('multiIconSetId' in component
        && typeof component.multiIconSetId === 'string'
        && 'normalIconId' in component
        && typeof component.normalIconId === 'string'
        && 'multiStateBindings' in component
        && Array.isArray(component.multiStateBindings)))
    && 'palette' in component
    && (component.palette === 'normal' || component.palette === 'alarm')
}

function existingItemItems(
  previousItems: Record<string, unknown>,
  component: SvgComponent,
): {
  shape?: unknown
  alarmShape?: unknown
  states?: Record<string, unknown>
  label?: unknown
  labelBackground?: unknown
} {
  return {
    shape: previousItems[component.shapeId],
    alarmShape: component.alarmShapeId
      ? previousItems[component.alarmShapeId]
      : undefined,
    states: Object.fromEntries(
      (component.multiStateBindings ?? []).map((binding) => [
        binding.shapeId,
        previousItems[binding.shapeId],
      ]),
    ),
    label: previousItems[component.labelId],
    labelBackground: previousItems[labelBackgroundId(component.labelId)],
  }
}

function writeComponentEntries(
  view: ApplyModelView,
  previousItems: Record<string, unknown>,
  component: SvgComponent,
  shapeNodes: Element[],
  labelBackgroundNode?: Element,
): void {
  const entries = buildComponentEntries(
    component,
    shapeNodes,
    existingItemItems(previousItems, component),
    labelBackgroundNode,
  )
  view.items[component.shapeId] = entries.shapeEntries[0]!
  if (component.template === 'icon-pair') {
    if (!component.alarmShapeId || !entries.shapeEntries[1]) {
      throw new Error(`元件「${component.label || '未命名'}」的正常／告警圖示項目不完整。`)
    }
    view.items[component.alarmShapeId] = entries.shapeEntries[1]
  }
  if (component.template === 'icon-multi') {
    for (const entry of entries.shapeEntries) {
      const id = entry.id
      if (typeof id !== 'string' || !id) {
        throw new Error(`元件「${component.label || '未命名'}」的多狀態圖示項目缺少 ID。`)
      }
      view.items[id] = entry
    }
  }
  view.items[component.labelId] = entries.labelEntry
  if (entries.labelBackgroundEntry) {
    view.items[labelBackgroundId(component.labelId)] = entries.labelBackgroundEntry
  }
}

function applyModelToViewInPlace(
  view: ApplyModelView,
  model: ApplyModel,
  options: ApplyModelToViewOptions,
): void {
  const doc = parseSvg(view.svgcontent, options.Parser)
  const floorPlanImage = model.floorPlan === true ? options.floorPlanImage : undefined
  if (floorPlanImage || model.components.some(
    (component) => component.template === 'icon'
      || component.template === 'icon-pair'
      || component.template === 'icon-multi',
  )) {
    ensureXlinkNamespace(doc)
  }
  const layer = findSvgLayer(doc)
  if (!layer) {
    throw new Error(`View「${view.name || view.id}」找不到可安全插入元件的 SVG 圖層。`)
  }

  const previousItems = { ...view.items }
  removeManagedFromView(view, model, doc)
  if (floorPlanImage) {
    // 底圖放在最底層，確保位於 Tag 與圖示之下
    const floorPlanSize = { width: getCanvasWidth(view.profile), height: getCanvasHeight(view.profile) }
    layer.insertBefore(buildFloorPlanNode(doc, floorPlanImage, floorPlanSize), layer.firstChild)
  }
  if (model.floorPlan === true) {
    // 平面圖 View 不保留群組標題與底框；舊輸出殘留的項目已由上一行移除
    model.floorTitles = {}
    model.floorTitleIds = {}
    model.floorFrames = {}
    model.floorFrameIds = {}
    model.floorFrameShapeIds = {}
  }
  const layout = layoutFloorViewComponents(
    model,
    options.tags,
    options.floorGroupFrame,
    getCanvasWidth(view.profile),
  )

  for (const section of layout.sections) {
    const key = floorKey(section.floor)
    if (model.floorPlan !== true) {
      const frameId = model.floorFrames[key] || options.allocateId('svg')
      const frameShapeId = model.floorFrameShapeIds[key]
        || (model.floorFrameShapeIds[key] = options.allocateId('SHE'))
      const titleId = model.floorTitles[key] || options.allocateId('svg')
      model.floorTitles[key] = titleId
      model.floorTitleIds[key] = [titleId]
      model.floorFrames[key] = frameId
      model.floorFrameIds[key] = [frameId]
      const floorNodes = buildFloorArtifactNodes(
        doc,
        section,
        { titleId, frameId, frameShapeId },
        model.grid,
        options.floorGroupFrame,
        {
          title: previousItems[titleId],
          frame: previousItems[frameId],
        },
      )

      insertFloorFrame(layer, floorNodes.frameNode, section, doc)
      view.items[frameId] = floorNodes.frameEntry
      layer.appendChild(floorNodes.titleNode)
      view.items[titleId] = floorNodes.titleEntry
    }

    for (const { component, placement } of section.entries) {
      if (component.managed === false) {
        if (!component.shapeId || !component.originalBounds) {
          throw new Error(`既有 Tag 元件 ${component.shapeId || component.key} 缺少位置資訊。`)
        }
        applyExistingTagLayout(doc, {
          shapeId: component.shapeId,
          originalBounds: component.originalBounds,
          companions: component.companions?.flatMap((companion) =>
            companion.id ? [{ id: companion.id }] : [],
          ),
        }, placement)
        continue
      }
      if (!isManagedComponent(component)) {
        throw new Error(`受管理元件「${component.key}」資料不完整，無法輸出 SVG。`)
      }

      const nodes = buildComponentNodes(
        doc,
        component,
        placement,
        model.grid,
        options.resolveIcon,
        options.allocateId,
        { labelBackground: model.floorPlan === true },
      )
      component.shapeInnerIds = nodes.shapeInnerIds
      // 底框要先放，才會墊在圖示與標籤之下
      if (nodes.labelBackgroundNode) layer.appendChild(nodes.labelBackgroundNode)
      for (const shapeNode of nodes.shapeNodes) layer.appendChild(shapeNode)
      layer.appendChild(nodes.labelNode)
      writeComponentEntries(
        view,
        previousItems,
        component,
        nodes.shapeNodes,
        nodes.labelBackgroundNode,
      )
    }
  }

  const cleanedArtifacts = cleanupInactiveFloorArtifacts(model, layout.sections)
  model.floorTitles = cleanedArtifacts.floorTitles
  model.floorTitleIds = cleanedArtifacts.floorTitleIds
  model.floorFrames = cleanedArtifacts.floorFrames
  model.floorFrameIds = cleanedArtifacts.floorFrameIds
  model.floorFrameShapeIds = cleanedArtifacts.floorFrameShapeIds
  view.svgcontent = options.serialize(doc)
}

function cloneComponents(
  components: readonly ApplyModelComponent[] | undefined,
): ApplyModelComponent[] | undefined {
  return components?.map((component) => ({
    ...component,
    shapeInnerIds: component.shapeInnerIds?.slice(),
    multiStateBindings: component.multiStateBindings?.map((binding) => ({ ...binding })),
    companions: component.companions?.map((companion) => ({
      ...companion,
      bounds: companion.bounds ? { ...companion.bounds } : undefined,
    })),
    originalBounds: component.originalBounds ? { ...component.originalBounds } : undefined,
  }))
}

export function applyModelToView(
  view: ApplyModelView,
  model: ApplyModel,
  options: ApplyModelToViewOptions,
): void {
  const stagedView: ApplyModelView = {
    ...view,
    items: { ...view.items },
  }
  const stagedModel: ApplyModel = {
    ...model,
    components: cloneComponents(model.components) ?? [],
    originalComponents: cloneComponents(model.originalComponents),
    floorTitles: { ...model.floorTitles },
    floorTitleIds: Object.fromEntries(
      Object.entries(model.floorTitleIds).map(([key, ids]) => [key, [...ids]]),
    ),
    floorFrames: { ...model.floorFrames },
    floorFrameIds: Object.fromEntries(
      Object.entries(model.floorFrameIds).map(([key, ids]) => [key, [...ids]]),
    ),
    floorFrameShapeIds: { ...model.floorFrameShapeIds },
    originalFloorTitleIds: model.originalFloorTitleIds
      ? Object.fromEntries(
        Object.entries(model.originalFloorTitleIds).map(([key, ids]) => [key, [...ids]]),
      )
      : undefined,
    originalFloorFrameIds: model.originalFloorFrameIds
      ? Object.fromEntries(
        Object.entries(model.originalFloorFrameIds).map(([key, ids]) => [key, [...ids]]),
      )
      : undefined,
  }

  applyModelToViewInPlace(stagedView, stagedModel, options)
  Object.assign(view, stagedView)
  Object.assign(model, stagedModel)
}
