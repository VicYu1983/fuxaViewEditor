import type { ExportViewModel } from '../config/prepareFuxaConfigExport'
import type { IndexedTag } from './index'
import { matchesTagQuery } from './search'

export function collectUsedTagIds(
  models: ReadonlyMap<string, ExportViewModel>,
): Set<string> {
  const used = new Set<string>()
  for (const model of models.values()) {
    for (const component of model.components) {
      if (component.tagId) used.add(component.tagId)
      for (const binding of component.multiStateBindings ?? []) {
        if (binding.tagId) used.add(binding.tagId)
      }
    }
  }
  return used
}

export function filterAddableTags(
  tags: readonly IndexedTag[],
  options: {
    usedTagIds: ReadonlySet<string>
    onlyUnused: boolean
    query: string
  },
): IndexedTag[] {
  return tags.filter((tag) => (
    (!options.onlyUnused || !options.usedTagIds.has(tag.id))
    && matchesTagQuery(
      [tag.deviceName, tag.name, tag.type, tag.memaddress, tag.id, tag.floor],
      options.query,
    )
  ))
}
