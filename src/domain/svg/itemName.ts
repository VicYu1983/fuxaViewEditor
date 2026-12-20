import { isRecord } from '../shared/isRecord'

export function itemName(item: unknown): string {
  return isRecord(item) && typeof item.name === 'string' ? item.name : ''
}
