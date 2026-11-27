// Here, floor means a Tag group within one View, not a cross-View building floor.
import type { FuxaConfig, FuxaTag } from '../../domain/config/types'
import { isRecord } from '../../domain/config/validateFuxaConfig'
import { normalizeFloor, setTagFloor } from '../../domain/tags/floor'
import { buildTagIndex } from '../../domain/tags/index'

export interface ApplyTagFloorsResult {
  config: FuxaConfig
  changedCount: number
}

export interface TagFloorAssignment {
  tagIds: readonly string[]
  value: unknown
}

function applyAssignments(
  config: FuxaConfig,
  assignments: readonly TagFloorAssignment[],
): number {
  const index = buildTagIndex(config)
  const changedTags = new Set<FuxaTag>()
  for (const { tagIds, value } of assignments) {
    const normalizedValue = normalizeFloor(value)
    for (const id of tagIds) {
      const indexed = index.get(id)
      if (!indexed) continue
      const tag = indexed.record
      const extra = isRecord(tag.extra) ? tag.extra : undefined
      const hasStoredFloor = Boolean(extra && Object.hasOwn(extra, 'floor'))
      const storedFloor = hasStoredFloor ? extra?.floor : undefined
      if (indexed.floor === normalizedValue && (
        normalizedValue ? storedFloor === normalizedValue : !hasStoredFloor
      )) continue
      changedTags.add(tag)
      setTagFloor(tag, value)
    }
  }
  return changedTags.size
}

export function applyTagFloors(
  source: FuxaConfig,
  tagIds: readonly string[],
  value: unknown,
): ApplyTagFloorsResult {
  return applyTagFloorAssignments(source, [{ tagIds, value }])
}

export function applyTagFloorAssignments(
  source: FuxaConfig,
  assignments: readonly TagFloorAssignment[],
): ApplyTagFloorsResult {
  const config = structuredClone(source)
  return {
    config,
    changedCount: applyAssignments(config, assignments),
  }
}
