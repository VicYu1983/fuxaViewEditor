import type { AutoViewDevicePlan } from '../../domain/views/autoViewComponentPlans'
import { summarizeAutoViewPlans } from '../../domain/views/autoViewComponentPlans'
import type { IndexedTag } from '../../domain/tags/index'

export function tagSummary(tags: readonly IndexedTag[]): string {
  if (tags.length === 0) return '沒有 Tag，不會建立'
  const names = tags.slice(0, 6).map((tag) => tag.name)
  return tags.length > names.length
    ? `${names.join('、')}…（共 ${tags.length} 筆）`
    : names.join('、')
}

export function summaryText(plans: readonly AutoViewDevicePlan[]): string {
  const summary = summarizeAutoViewPlans(plans)
  const parts = [
    summary.multiComponentCount > 0 ? `多狀態 ${summary.multiComponentCount}` : '',
    summary.pairComponentCount > 0 ? `正常／告警 ${summary.pairComponentCount}` : '',
    summary.singleIconComponentCount > 0 ? `一般圖示 ${summary.singleIconComponentCount}` : '',
    summary.switchComponentCount > 0 ? `Switch ${summary.switchComponentCount}` : '',
    summary.rectComponentCount > 0 ? `矩形 ${summary.rectComponentCount}` : '',
  ].filter(Boolean)
  return parts.length > 0 ? parts.join('、') : '沒有可建立的元件'
}
