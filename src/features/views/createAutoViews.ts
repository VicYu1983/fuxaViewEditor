import type { ExportViewModel } from '../../domain/config/prepareFuxaConfigExport'
import type { FuxaConfig } from '../../domain/config/types'
import { isRecord } from '../../domain/shared/isRecord'
import type { IconLibraryEntry, IconPair } from '../../domain/icons/iconLibrary'
import { saveIconLibrary } from '../../domain/icons/iconLibrary'
import { buildTagGroupAssignments } from '../../domain/tags/groupMapping'
import { isAutoFilledTag, isBooleanTag, isCoilTag, type IndexedTag } from '../../domain/tags/index'
import {
  BA_DISCONNECT_VIEW_NAME,
  buildBaDisconnectPlans,
  findBaDisconnectIcon,
  resolveBaDisconnectStationTags,
} from '../../domain/views/baDisconnectView'
import {
  AUTO_VIEW_EMPTY_VIEW_NAME,
  classifyTagsForViews,
  DEFAULT_AUTO_VIEW_MAPPING,
  filterAutoViewTags,
  isAutoViewSystemTag,
  UNCLASSIFIED_VIEW_NAME,
} from '../../domain/views/autoViewMapping'
import {
  buildAutoViewComponentPlans,
  summarizeAutoViewPlans,
  type AutoViewDevicePlan,
  type AutoViewIconOverrides,
} from '../../domain/views/autoViewComponentPlans'
import {
  DEFAULT_AUTO_STATE_MAPPING,
} from '../../domain/views/autoViewStateMapping'
import { applyTagFloorAssignments } from '../floors/applyTagFloors'
import { createAutoViewComponents } from '../tags/createAutoViewComponents'
import { collectUsedIds, createViewComponents } from '../tags/createViewComponents'
import { createBlankView, type CreateBlankViewRuntime } from './createBlankView'
import { createEmptyViewModel } from './createViewModel'

export interface CreateAutoViewsOptions {
  tags: readonly IndexedTag[]
  includeAutoFilled?: boolean
  /** Boolean Coil 是否建立為 Switch，預設 true。 */
  coilSwitchEnabled?: boolean
  /** Tag 名稱 → 狀態自動配對用的圖示庫。 */
  iconLibrary?: readonly IconLibraryEntry[]
  /** 以裝置鍵覆寫圖示組；值為 auto／none／entry:<iconId>。 */
  iconOverrides?: AutoViewIconOverrides
  /** 已解析的 BA 站點 Tag；未提供時由 baDisconnect 設定或名稱偵測。 */
  baStations?: readonly IndexedTag[]
  /** BA 站點固定使用的圖示組；未提供時從圖示庫尋找「路由器」。 */
  baIcon?: IconPair
}

export interface CreateAutoViewsResult {
  config: FuxaConfig
  models: Map<string, ExportViewModel>
  viewIds: string[]
  addedTagCount: number
  unclassifiedTagCount: number
  /** 因「排除自動補位 Tag」而未加入的數量。 */
  skippedTagCount: number
  /** 因屬系統 Tag（連線狀態／語音橋接）而未加入的數量。 */
  systemTagCount: number
  multiStateComponentCount: number
  pairComponentCount: number
  singleIconComponentCount: number
  switchComponentCount: number
  rectComponentCount: number
  /** 有圖示／狀態警告的裝置數。 */
  iconWarningCount: number
  /** 解析到的 BA 站點數。 */
  baTagCount: number
  /** 是否建立了「BA模組狀態」View（站點存在且找到圖示）。 */
  baViewCreated: boolean
  /** 依設備名稱自動更新的 Tag 群組數。 */
  tagGroupUpdatedCount: number
}

interface ViewGroup {
  name: string
  tags: IndexedTag[]
  viewKey: string
  ba?: boolean
}

interface BuildAutoViewsOptions {
  iconLibrary: readonly IconLibraryEntry[]
  coilSwitchEnabled: boolean
  iconOverrides?: AutoViewIconOverrides
  baIcon?: IconPair
}

interface BuiltAutoViews {
  models: Map<string, ExportViewModel>
  viewIds: string[]
  addedTagCount: number
  allPlans: AutoViewDevicePlan[]
}

function buildViewGroups(
  classification: ReturnType<typeof classifyTagsForViews>,
  baStations: readonly IndexedTag[],
  baIcon: IconPair | undefined,
): { groups: ViewGroup[]; baViewCreated: boolean } {
  const groups: ViewGroup[] = classification.groups
    .filter((group) => group.tags.length > 0)
    .map((group) => ({ name: group.name, tags: group.tags, viewKey: group.name }))
  if (classification.unclassified.length > 0) {
    groups.push({
      name: UNCLASSIFIED_VIEW_NAME,
      tags: classification.unclassified,
      viewKey: '__unclassified__',
    })
  }
  const baViewCreated = baStations.length > 0 && baIcon !== undefined
  if (baViewCreated) {
    groups.push({
      name: BA_DISCONNECT_VIEW_NAME,
      tags: [...baStations],
      viewKey: '__ba_disconnect__',
      ba: true,
    })
  }
  if (groups.length === 0) {
    groups.push({ name: AUTO_VIEW_EMPTY_VIEW_NAME, tags: [], viewKey: '' })
  }
  return { groups, baViewCreated }
}

function buildGroupModel(
  next: FuxaConfig,
  viewId: string,
  group: ViewGroup,
  models: ReadonlyMap<string, ExportViewModel>,
  options: BuildAutoViewsOptions,
  runtime: CreateBlankViewRuntime,
  usedIds: Set<string>,
): { model: ExportViewModel; plans: AutoViewDevicePlan[]; addedTagCount: number } {
  let model = createEmptyViewModel(next, viewId)
  if (group.ba && options.baIcon) {
    const plans = buildBaDisconnectPlans(group.tags, options.baIcon)
    model = createAutoViewComponents(next, model, models, plans, runtime, usedIds)
    return { model, plans, addedTagCount: group.tags.length }
  }
  if (group.tags.length === 0) return { model, plans: [], addedTagCount: 0 }

  const plans = buildAutoViewComponentPlans({
    tags: group.tags,
    viewKey: group.viewKey,
    stateMapping: DEFAULT_AUTO_STATE_MAPPING,
    icons: options.iconLibrary,
    coilSwitchEnabled: options.coilSwitchEnabled,
    iconOverrides: options.iconOverrides,
  })
  const hasIconPlans = plans.some((plan) => plan.components.some(
    (component) => component.kind !== 'switch' && component.kind !== 'rect',
  ))
  if (hasIconPlans || options.iconLibrary.length > 0) {
    model = createAutoViewComponents(next, model, models, plans, runtime, usedIds)
  } else {
    // 沒有圖示庫時維持原有行為：Boolean Coil 使用 Switch，其餘矩形。
    const switchTagIds = options.coilSwitchEnabled
      ? new Set(group.tags
        .filter((tag) => isCoilTag(tag) && isBooleanTag(tag))
        .map((tag) => tag.id))
      : new Set<string>()
    model = createViewComponents(
      next,
      model,
      models,
      group.tags,
      runtime,
      'rect',
      [],
      switchTagIds,
      usedIds,
    )
  }
  return { model, plans, addedTagCount: group.tags.length }
}

function buildAutoViews(
  next: FuxaConfig,
  groupsToCreate: readonly ViewGroup[],
  options: BuildAutoViewsOptions,
  runtime: CreateBlankViewRuntime,
  usedIds: Set<string>,
  referenceView: { id: string } | undefined,
): BuiltAutoViews {
  let pendingReference = referenceView
  return groupsToCreate.reduce<BuiltAutoViews>((state, group) => {
    const { view } = createBlankView(
      next,
      group.name,
      state.viewIds[0] ?? referenceView?.id ?? '',
      runtime,
      usedIds,
    )
    if (typeof view.id !== 'string' || !view.id) {
      throw new Error(`建立 View「${group.name}」時缺少有效 ID。`)
    }
    const viewId = view.id
    if (pendingReference) {
      next.hmi.views = next.hmi.views.filter((candidate) => candidate !== pendingReference)
      pendingReference = undefined
    }
    next.hmi.views.push(view)

    const built = buildGroupModel(next, viewId, group, state.models, options, runtime, usedIds)
    return {
      models: new Map(state.models).set(viewId, built.model),
      viewIds: [...state.viewIds, viewId],
      addedTagCount: state.addedTagCount + built.addedTagCount,
      allPlans: [...state.allPlans, ...built.plans],
    }
  }, { models: new Map(), viewIds: [], addedTagCount: 0, allPlans: [] })
}

/**
 * 清除所有 View，依工具內固定分類表建立 View 並加入 Tag 元件。
 * 不修改輸入的 config；呼叫端需把回傳的 config／models 寫回編輯器。
 */
export function createAutoViews(
  config: FuxaConfig,
  options: CreateAutoViewsOptions,
  runtime: CreateBlankViewRuntime,
): CreateAutoViewsResult {
  const iconLibrary = options.iconLibrary ?? []
  const baStations = options.baStations ?? resolveBaDisconnectStationTags(config, options.tags)
  const baIcon = options.baIcon ?? findBaDisconnectIcon(iconLibrary)
  const baTagIds = new Set(baStations.map((tag) => tag.id))
  const includeAutoFilled = options.includeAutoFilled === true
  const nonBaTags = options.tags.filter((tag) => !baTagIds.has(tag.id))
  const tags = filterAutoViewTags(nonBaTags, includeAutoFilled)
  const systemTagCount = nonBaTags.filter(isAutoViewSystemTag).length
  const skippedTagCount = includeAutoFilled
    ? 0
    : nonBaTags.filter((tag) => !isAutoViewSystemTag(tag) && isAutoFilledTag(tag)).length
  const classification = classifyTagsForViews(tags, DEFAULT_AUTO_VIEW_MAPPING)
  const groupResult = applyTagFloorAssignments(
    config,
    buildTagGroupAssignments(options.tags),
  )
  const next = groupResult.config

  // 沿用舊專案第一個 View 的畫布設定（背景色等）；尺寸使用新建 View 的預設值。
  const templateProfile = config.hmi.views
    .flatMap((view) => (isRecord(view) && isRecord(view.profile) ? [view.profile] : []))[0]
  const referenceView = templateProfile
    ? {
      id: '__auto_view_reference__',
      name: '',
      profile: structuredClone(templateProfile),
      items: {},
      svgcontent: '',
    }
    : undefined

  next.hmi.views = referenceView ? [referenceView] : []
  const layout = isRecord(next.hmi.layout) ? next.hmi.layout : undefined
  if (layout) {
    layout.start = ''
    const navigation = isRecord(layout.navigation) ? layout.navigation : undefined
    // 舊導覽項目可能指向已刪除的 View；清空後由匯出流程依新 View 重建。
    if (navigation) navigation.items = []
  }
  if (options.iconLibrary !== undefined) saveIconLibrary(next, iconLibrary)

  const { groups: groupsToCreate, baViewCreated } = buildViewGroups(
    classification,
    baStations,
    baIcon,
  )
  const usedIds = collectUsedIds(next, new Map<string, ExportViewModel>(), runtime.Parser)
  const built = buildAutoViews(
    next,
    groupsToCreate,
    {
      iconLibrary,
      coilSwitchEnabled: options.coilSwitchEnabled !== false,
      iconOverrides: options.iconOverrides,
      baIcon,
    },
    runtime,
    usedIds,
    referenceView,
  )

  if (layout) layout.start = built.viewIds[0] ?? ''

  const summary = summarizeAutoViewPlans(built.allPlans)
  return {
    config: next,
    models: built.models,
    viewIds: built.viewIds,
    addedTagCount: built.addedTagCount,
    unclassifiedTagCount: classification.unclassified.length,
    skippedTagCount,
    systemTagCount,
    multiStateComponentCount: summary.multiComponentCount,
    pairComponentCount: summary.pairComponentCount,
    singleIconComponentCount: summary.singleIconComponentCount,
    switchComponentCount: summary.switchComponentCount,
    rectComponentCount: summary.rectComponentCount,
    iconWarningCount: summary.warningDeviceCount,
    baTagCount: baStations.length,
    baViewCreated,
    tagGroupUpdatedCount: groupResult.changedCount,
  }
}
