import type { IconLibraryEntry } from '../icons/iconLibrary'
import {
  buildAutoViewComponentPlans,
  isAutoViewPlanMatched,
  type AutoViewDevicePlan,
  type AutoViewIconOverrides,
} from './autoViewComponentPlans'
import {
  filterAutoViewTags,
  isAutoViewSystemTag,
  UNCLASSIFIED_VIEW_NAME,
  type AutoViewClassification,
} from './autoViewMapping'
import { isAutoFilledTag, type IndexedTag } from '../tags/index'
import type { AutoViewStateGroup } from './autoViewStateMapping'

const UNCLASSIFIED_VIEW_KEY = '__unclassified__'

export interface AutoViewPreviewGroup {
  viewKey: string
  name: string
  plans: AutoViewDevicePlan[]
}

export function buildAutoViewPreviewGroups(
  classification: AutoViewClassification,
  options: {
    stateMapping: readonly AutoViewStateGroup[]
    icons: readonly IconLibraryEntry[]
    coilSwitchEnabled: boolean
    iconOverrides: AutoViewIconOverrides
  },
): AutoViewPreviewGroup[] {
  const groups = classification.groups
    .filter((group) => group.tags.length > 0)
    .map((group) => ({
      viewKey: group.name,
      name: group.name,
      plans: buildAutoViewComponentPlans({
        tags: group.tags,
        viewKey: group.name,
        stateMapping: options.stateMapping,
        icons: options.icons,
        coilSwitchEnabled: options.coilSwitchEnabled,
        iconOverrides: options.iconOverrides,
      }),
    }))
  if (classification.unclassified.length === 0) return groups
  return [
    ...groups,
    {
      viewKey: UNCLASSIFIED_VIEW_KEY,
      name: UNCLASSIFIED_VIEW_NAME,
      plans: buildAutoViewComponentPlans({
        tags: classification.unclassified,
        viewKey: UNCLASSIFIED_VIEW_KEY,
        stateMapping: options.stateMapping,
        icons: options.icons,
        coilSwitchEnabled: options.coilSwitchEnabled,
        iconOverrides: options.iconOverrides,
      }),
    },
  ]
}

export function filterPreviewGroupsByMatch(
  views: readonly AutoViewPreviewGroup[],
  matched: boolean,
): AutoViewPreviewGroup[] {
  return views
    .map((view) => ({
      ...view,
      plans: view.plans.filter((plan) => isAutoViewPlanMatched(plan) === matched),
    }))
    .filter((view) => view.plans.length > 0)
}

export function countAutoViewViewsToCreate(
  classification: AutoViewClassification,
  baViewIncluded: boolean,
): number {
  return classification.groups.filter((group) => group.tags.length > 0).length
    + (classification.unclassified.length > 0 ? 1 : 0)
    + (baViewIncluded ? 1 : 0)
}

export function countExcludedAutoFilledTags(
  tags: readonly IndexedTag[],
  includeAutoFilled: boolean,
): number {
  if (includeAutoFilled) return 0
  return tags.filter((tag) => !isAutoViewSystemTag(tag) && isAutoFilledTag(tag)).length
}

export function countEligibleTagsForAutoView(
  tags: readonly IndexedTag[],
  includeAutoFilled: boolean,
): number {
  return filterAutoViewTags(tags, includeAutoFilled).length
}

export function countNonBaSystemTags(tags: readonly IndexedTag[]): number {
  return tags.filter(isAutoViewSystemTag).length
}
