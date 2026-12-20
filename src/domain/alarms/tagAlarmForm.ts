import type { FuxaViewSummary } from '../config/types'
import type { IndexedTag } from '../tags/index'
import type { TagAlarmDraft, TagAlarmLevel } from './manageTagAlarms'

export function selectAlarmTags(
  tags: readonly IndexedTag[],
  tagIds: readonly string[],
): IndexedTag[] {
  const byId = new Map<string, IndexedTag>()
  for (const tag of tags) {
    if (!byId.has(tag.id)) byId.set(tag.id, tag)
  }
  return tagIds.flatMap((tagId) => {
    const tag = byId.get(tagId)
    return tag ? [tag] : []
  })
}

export function autoAlarmTargetViewId(
  options: readonly FuxaViewSummary[] | undefined,
): string {
  return options?.length === 1 ? options[0]?.id ?? '' : ''
}

export function areAlarmTargetsMissing(
  selectedTags: readonly IndexedTag[],
  selectedIdCount: number,
  viewOptions: ReadonlyMap<string, FuxaViewSummary[]>,
  targetViewIds: Readonly<Record<string, string>>,
): boolean {
  return selectedTags.some((tag) => (
    !viewOptions.get(tag.id)?.some((view) => view.id === targetViewIds[tag.id])
  )) || selectedTags.length !== selectedIdCount
}

export function canSubmitTagAlarms(
  selectedIdCount: number,
  text: string,
  targetsMissing: boolean,
): boolean {
  return selectedIdCount > 0 && Boolean(text.trim()) && !targetsMissing
}

export function buildTagAlarmDrafts(
  selectedTags: readonly IndexedTag[],
  state: {
    text: string
    level: TagAlarmLevel
    inversionByTag: ReadonlyMap<string, boolean>
    inversionDrafts: Readonly<Record<string, boolean>>
    targetViewIds: Readonly<Record<string, string>>
  },
): TagAlarmDraft[] {
  return selectedTags.map((tag) => ({
    tagId: tag.id,
    tagName: tag.name,
    text: state.text,
    level: state.level,
    invertState: state.inversionByTag.get(tag.id)
      ?? state.inversionDrafts[tag.id]
      ?? false,
    viewId: state.targetViewIds[tag.id] ?? '',
  }))
}
