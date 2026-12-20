import { isRecord } from '../shared/isRecord'

export function hasViewShape(view: unknown): boolean {
  return isRecord(view)
    && typeof view.id === 'string'
    && isRecord(view.items)
    && typeof view.svgcontent === 'string'
}

export interface RemoveLayoutViewReferencesResult {
  layout: unknown
  removed: number
}

export function removeLayoutViewReferences(
  layout: unknown,
  viewId: string,
  replacementViewId: string,
): RemoveLayoutViewReferencesResult {
  let removed = 0

  function visit(value: unknown): unknown {
    if (Array.isArray(value)) {
      let changed = false
      const kept: unknown[] = []
      for (const entry of value) {
        if (isRecord(entry) && entry.view === viewId) {
          removed += 1
          changed = true
          continue
        }
        const nextEntry = visit(entry)
        if (nextEntry !== entry) changed = true
        kept.push(nextEntry)
      }
      return changed ? kept : value
    }

    if (!isRecord(value)) return value
    let changed = false
    const next: Record<string, unknown> = {}
    for (const [key, child] of Object.entries(value)) {
      if (key === 'view' && child === viewId) {
        removed += 1
        changed = true
        continue
      }
      if (key === 'start') {
        next[key] = child
        continue
      }
      const nextChild = visit(child)
      if (nextChild !== child) changed = true
      next[key] = nextChild
    }
    return changed ? next : value
  }

  let nextLayout = visit(layout)
  if (isRecord(nextLayout) && nextLayout.start === viewId) {
    nextLayout = { ...nextLayout, start: replacementViewId }
    removed += 1
  }
  return { layout: nextLayout, removed }
}
