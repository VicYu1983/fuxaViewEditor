// Here, floor means a Tag group within one View, not a cross-View building floor.
import type { FloorLayoutSection } from '../layout/floorLayout'
import { floorKey } from './floorArtifactKeys'

export interface FloorArtifactModel {
  floorTitles: Record<string, string>
  floorTitleIds: Record<string, string[]>
  floorFrames: Record<string, string>
  floorFrameIds: Record<string, string[]>
  floorFrameShapeIds: Record<string, string>
}

function keepActive<T>(
  record: Record<string, T>,
  activeKeys: ReadonlySet<string>,
): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([key]) => activeKeys.has(key)))
}

export function cleanupInactiveFloorArtifacts(
  model: FloorArtifactModel,
  sections: readonly FloorLayoutSection[],
): FloorArtifactModel {
  const activeKeys = new Set(sections.map((section) => floorKey(section.floor)))
  return {
    floorTitles: keepActive(model.floorTitles, activeKeys),
    floorTitleIds: keepActive(model.floorTitleIds, activeKeys),
    floorFrames: keepActive(model.floorFrames, activeKeys),
    floorFrameIds: keepActive(model.floorFrameIds, activeKeys),
    floorFrameShapeIds: keepActive(model.floorFrameShapeIds, activeKeys),
  }
}
