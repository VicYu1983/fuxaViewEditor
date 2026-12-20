import { normalizeFloor } from '../tags/floor'

/** 標記由工具寫入的樓層版面 transform，與使用者手動 transform 區分。 */
export const FLOOR_LAYOUT_MARKER = 'floor-layout-v1'

export const FLOOR_LAYOUT_TRANSFORM = /^translate\(-?\d+(?:\.\d+)? -?\d+(?:\.\d+)?\)$/

/** 樓層分組（View 內的 Tag 群組）在 extra 索引使用的 key。 */
export function floorKey(floor: string): string {
  return `floor:${normalizeFloor(floor)}`
}
