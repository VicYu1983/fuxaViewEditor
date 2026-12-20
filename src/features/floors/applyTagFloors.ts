// Here, floor means a Tag group within one View, not a cross-View building floor.
import type { FuxaConfig, FuxaTag } from '../../domain/config/types'
import { isRecord } from '../../domain/shared/isRecord'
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

interface FloorState {
  floor: string
  storedFloor: unknown
  hasStoredFloor: boolean
}

interface PendingFloorWrite {
  tag: FuxaTag
  value: unknown
}

function initialState(tag: FuxaTag, floor: string): FloorState {
  const extra = isRecord(tag.extra) ? tag.extra : undefined
  const hasStoredFloor = Boolean(extra && Object.hasOwn(extra, 'floor'))
  return {
    floor,
    storedFloor: hasStoredFloor ? extra?.floor : undefined,
    hasStoredFloor,
  }
}

function applyAssignments(
  config: FuxaConfig,
  assignments: readonly TagFloorAssignment[],
): number {
  const index = buildTagIndex(config)
  const plan = assignments.reduce<{
    writes: PendingFloorWrite[]
    changedTags: Set<FuxaTag>
    states: Map<FuxaTag, FloorState>
  }>((state, { tagIds, value }) => {
    const normalizedValue = normalizeFloor(value)
    return tagIds.reduce((current, id) => {
      const indexed = index.get(id)
      if (!indexed) return current
      const tag = indexed.record
      const tagState = current.states.get(tag) ?? initialState(tag, indexed.floor)
      const unchanged = tagState.floor === normalizedValue && (
        normalizedValue ? tagState.storedFloor === normalizedValue : !tagState.hasStoredFloor
      )
      if (unchanged) return current
      return {
        writes: [...current.writes, { tag, value }],
        changedTags: new Set([...current.changedTags, tag]),
        states: new Map(current.states).set(tag, {
          floor: normalizedValue,
          storedFloor: normalizedValue || undefined,
          hasStoredFloor: Boolean(normalizedValue),
        }),
      }
    }, state)
  }, { writes: [], changedTags: new Set(), states: new Map() })

  for (const { tag, value } of plan.writes) setTagFloor(tag, value)
  return plan.changedTags.size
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
