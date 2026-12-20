import { isRecord } from '../shared/isRecord'

/** 以 key 或 Tag 記錄的 id 尋找項目的 [key, record]；找不到或值不是物件時回傳 undefined。 */
export function findTagEntry(
  tags: Record<string, unknown>,
  tagId: string,
): [string, Record<string, unknown>] | undefined {
  const entry = Object.entries(tags).find(([key, value]) => (
    key === tagId || (isRecord(value) && value.id === tagId)
  ))
  return entry && isRecord(entry[1]) ? [entry[0], entry[1]] : undefined
}
