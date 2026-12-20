import {
  Alert,
  Empty,
  Select,
  Tabs,
  Tag,
  Typography,
} from 'antd'
import type { IconLibraryEntry } from '../../domain/icons/iconLibrary'
import type {
  AutoViewDevicePlan,
  AutoViewPlanSummary,
} from '../../domain/views/autoViewComponentPlans'
import {
  AUTO_VIEW_ICON_AUTO,
  AUTO_VIEW_ICON_ENTRY_PREFIX,
  AUTO_VIEW_ICON_NONE,
} from '../../domain/views/autoViewComponentPlans'
import type { AutoViewPreviewGroup } from '../../domain/views/autoViewDialog'
import { getAutoViewIconTypeLabel } from '../../domain/views/autoViewIconMatching'
import { tagSummary } from './autoViewFormat'

const { Text } = Typography

export interface AutoViewPlanEditorProps {
  iconLibrary: readonly IconLibraryEntry[]
  iconLibraryLoading: boolean
  iconLibraryError?: string
  editablePlans: readonly AutoViewDevicePlan[]
  editableSummary: AutoViewPlanSummary
  matchedPlanCount: number
  matchedViewPlans: readonly AutoViewPreviewGroup[]
  unmatchedViewPlans: readonly AutoViewPreviewGroup[]
  onIconOverrideChange: (plan: AutoViewDevicePlan, value: string) => void
}

export function AutoViewPlanEditor({
  iconLibrary,
  iconLibraryLoading,
  iconLibraryError,
  editablePlans,
  editableSummary,
  matchedPlanCount,
  matchedViewPlans,
  unmatchedViewPlans,
  onIconOverrideChange,
}: AutoViewPlanEditorProps) {
  function renderPlanGroups(views: readonly AutoViewPreviewGroup[]) {
    return (
      <div className="auto-view-plan-list">
        {views.map((view) => (
          <div key={view.viewKey}>
            <Text strong>{view.name}</Text>
            {view.plans.map((plan) => (
              <div className="auto-view-plan-row" key={plan.key}>
                <div className="auto-view-plan-meta">
                  <Tag color={plan.warnings.length > 0 ? 'orange' : plan.iconId ? 'blue' : 'default'}>
                    {plan.iconId ? (plan.autoIconName ?? '已選圖示') : '無圖示'}
                  </Tag>
                  <Text strong>{plan.base}</Text>
                  <Text type="secondary">{tagSummary(plan.tags)}</Text>
                  {plan.warnings.map((warning) => (
                    <Text type="warning" key={warning}>{warning}</Text>
                  ))}
                </div>
                <Select
                  aria-label={`${plan.base} 圖示組`}
                  showSearch
                  optionFilterProp="label"
                  value={plan.overrideValue}
                  options={[
                    {
                      value: AUTO_VIEW_ICON_AUTO,
                      label: plan.autoIconId
                        ? `自動（${plan.autoIconName ?? plan.autoIconId}）`
                        : '自動（未配對）',
                    },
                    { value: AUTO_VIEW_ICON_NONE, label: '不使用圖示' },
                    ...iconLibrary.map((icon) => ({
                      value: `${AUTO_VIEW_ICON_ENTRY_PREFIX}${icon.id}`,
                      label: `${icon.name}（${getAutoViewIconTypeLabel(icon)}）`,
                    })),
                  ]}
                  onChange={(value) => onIconOverrideChange(plan, value)}
                />
              </div>
            ))}
          </div>
        ))}
      </div>
    )
  }

  return (
    <div>
      <Text strong>圖示與狀態配對</Text>
      <div>
        <Text type="secondary">
          依 Tag 名稱自動配對圖示組；名稱越長優先，並套用異體字、水位與通用泵浦後備規則。可在下方逐一改選。
        </Text>
      </div>
      {iconLibraryLoading && (
        <Alert
          type="info"
          showIcon
          title="正在載入預設圖示庫"
          description="載入完成後會自動更新配對結果。"
        />
      )}
      {iconLibraryError && (
        <Alert
          type="warning"
          showIcon
          title="預設圖示庫載入失敗"
          description={iconLibraryError}
        />
      )}
      <details className="auto-view-plan-details">
        <summary>
          {`檢視／調整 ${editablePlans.length} 個裝置（已配對 ${editableSummary.matchedDeviceCount}，警告 ${editableSummary.warningDeviceCount}）`}
        </summary>
        <Tabs
          size="small"
          items={[
            {
              key: 'matched',
              label: `已配對 ${matchedPlanCount}`,
              children: matchedPlanCount > 0
                ? renderPlanGroups(matchedViewPlans)
                : (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="沒有已配對圖示的裝置。"
                  />
                ),
            },
            {
              key: 'unmatched',
              label: `找不到對應 ${editablePlans.length - matchedPlanCount}`,
              children: editablePlans.length > matchedPlanCount
                ? renderPlanGroups(unmatchedViewPlans)
                : (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="所有裝置都已配對圖示。"
                  />
                ),
            },
          ]}
        />
      </details>
    </div>
  )
}
