export interface SelectionState {
  checked: boolean
  indeterminate: boolean
  disabled: boolean
}

export function toggleIds(
  current: ReadonlySet<string>,
  ids: readonly string[],
  checked: boolean,
): Set<string> {
  const next = new Set(current)
  for (const id of ids) {
    if (checked) next.add(id)
    else next.delete(id)
  }
  return next
}

export function selectionState(
  visibleIds: readonly string[],
  selectedIds: ReadonlySet<string>,
): SelectionState {
  const visibleSelectedCount = visibleIds.filter((id) => selectedIds.has(id)).length
  return {
    checked: visibleIds.length > 0 && visibleSelectedCount === visibleIds.length,
    indeterminate: visibleSelectedCount > 0 && visibleSelectedCount < visibleIds.length,
    disabled: visibleIds.length === 0,
  }
}
