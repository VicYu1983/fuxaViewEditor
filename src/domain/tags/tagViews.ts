import type { FuxaViewSummary, ParsedFuxaConfig } from '../config/types'
import type { ExportViewModel } from '../config/prepareFuxaConfigExport'
import { isRecord } from '../shared/isRecord'
import type { IndexedTag } from './index'

export function buildDuplicateTagGroups(tags: readonly IndexedTag[]): IndexedTag[][] {
  const names = new Map<string, IndexedTag[]>()
  for (const tag of tags) {
    const name = tag.name.trim().toLocaleLowerCase()
    if (!name) continue
    const group = names.get(name) ?? []
    group.push(tag)
    names.set(name, group)
  }
  return [...names.values()].filter((group) => group.length > 1)
}

export interface DuplicateTagGroupSummary {
  totalTagCount: number
  visibleGroups: Array<{ key: string; label: string }>
  hiddenGroupCount: number
}

export function summarizeDuplicateTagGroups(
  groups: readonly IndexedTag[][],
  maxVisible = 8,
): DuplicateTagGroupSummary {
  const visibleGroups = groups.slice(0, maxVisible).flatMap((group) => {
    const firstTag = group[0]
    if (!firstTag) return []
    return [{
      key: firstTag.name.trim().toLocaleLowerCase(),
      label: `${firstTag.name}：${group.map((tag) => tag.deviceName).join('、')}`,
    }]
  })
  return {
    totalTagCount: groups.reduce((count, group) => count + group.length, 0),
    visibleGroups,
    hiddenGroupCount: Math.max(0, groups.length - maxVisible),
  }
}

export function buildTagViewOptions(
  config: Pick<ParsedFuxaConfig, 'rawConfig' | 'views'>,
  models: ReadonlyMap<string, ExportViewModel>,
): Map<string, FuxaViewSummary[]> {
  let viewById: Map<string, FuxaViewSummary> | undefined
  const viewFor = (viewId: string, viewName?: string): FuxaViewSummary => {
    viewById ??= new Map(config.views.map((view) => [view.id, view]))
    return viewById.get(viewId) ?? { id: viewId, key: viewId, name: viewName || viewId }
  }
  const entries: Array<{ tagId: string; view: FuxaViewSummary }> = []
  const addTagView = (tagId: string, viewId: string, viewName?: string) => {
    entries.push({ tagId, view: viewFor(viewId, viewName) })
  }
  if (Array.isArray(config.rawConfig.hmi.views)) {
    for (const rawView of config.rawConfig.hmi.views) {
      if (!isRecord(rawView) || !isRecord(rawView.items)) continue
      const viewId = typeof rawView.id === 'string' ? rawView.id : ''
      if (!viewId) continue
      for (const item of Object.values(rawView.items)) {
        if (!isRecord(item) || !isRecord(item.property)) continue
        const tagId = item.property.variableId
        if (typeof tagId === 'string') {
          addTagView(tagId, viewId, String(rawView.name || viewId))
        }
      }
    }
  }
  for (const [viewId, model] of models) {
    const viewName = viewFor(viewId).name
    for (const component of model.components) {
      if (component.tagId) addTagView(component.tagId, viewId, viewName)
      for (const binding of component.multiStateBindings ?? []) {
        if (binding.tagId) addTagView(binding.tagId, viewId, viewName)
      }
    }
  }
  return entries.reduce<Map<string, FuxaViewSummary[]>>((optionsByTag, { tagId, view }) => {
    const options = optionsByTag.get(tagId) ?? []
    if (!options.some((candidate) => candidate.id === view.id)) options.push(view)
    optionsByTag.set(tagId, options)
    return optionsByTag
  }, new Map())
}
