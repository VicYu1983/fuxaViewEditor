import { Alert, Empty, Space, Tag, Typography } from 'antd'
import type { IconPair } from '../../domain/icons/iconLibrary'
import type { IndexedTag } from '../../domain/tags/index'
import type {
  AutoViewDevicePlan,
  AutoViewPlanSummary,
} from '../../domain/views/autoViewComponentPlans'
import type { AutoViewClassification } from '../../domain/views/autoViewMapping'
import { UNCLASSIFIED_VIEW_NAME } from '../../domain/views/autoViewMapping'
import type { AutoViewPreviewGroup } from '../../domain/views/autoViewDialog'
import { BA_DISCONNECT_VIEW_NAME } from '../../domain/views/baDisconnectView'
import { summaryText, tagSummary } from './autoViewFormat'

const { Text } = Typography

export interface AutoViewPreviewProps {
  eligibleTagCount: number
  baStations: readonly IndexedTag[]
  baIcon?: IconPair
  excludedParts: string[]
  effectiveViewCount: number
  totalSummary: AutoViewPlanSummary
  classification: AutoViewClassification
  viewPlans: readonly AutoViewPreviewGroup[]
  baPlans: readonly AutoViewDevicePlan[]
}

export function AutoViewPreview({
  eligibleTagCount,
  baStations,
  baIcon,
  excludedParts,
  effectiveViewCount,
  totalSummary,
  classification,
  viewPlans,
  baPlans,
}: AutoViewPreviewProps) {
  return (
    <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      <div>
        <Text strong>預覽</Text>
        <div>
          <Text type="secondary">
            可分類 Tag {eligibleTagCount} 筆
            {baStations.length > 0 ? `；BA 站點 ${baStations.length} 筆（自動附加 ${BA_DISCONNECT_VIEW_NAME}）` : ''}
            {excludedParts.length > 0 ? `（已排除 ${excludedParts.join('、')}）` : ''}
            ；將建立 {effectiveViewCount} 個 View。
            多狀態 {totalSummary.multiComponentCount}、正常／告警 {totalSummary.pairComponentCount}
            、Switch {totalSummary.switchComponentCount}、矩形 {totalSummary.rectComponentCount}
            {totalSummary.warningDeviceCount > 0
              ? `；${totalSummary.warningDeviceCount} 個裝置有配對警告。`
              : '。'}
          </Text>
        </div>
        {eligibleTagCount === 0 && baStations.length === 0 ? (
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description="目前沒有可加入的 Tag；套用後會建立一個空白 MainView。"
            style={{ margin: '12px 0' }}
          />
        ) : (
          <div className="auto-view-preview">
            {classification.groups.map((group, index) => {
              const plans = viewPlans.find((view) => view.viewKey === group.name)?.plans ?? []
              return (
                <div className="auto-view-preview-row" key={`mapped-${index}`}>
                  <Tag color={group.tags.length > 0 ? 'blue' : 'default'}>
                    {group.tags.length} 筆
                  </Tag>
                  <div className="auto-view-preview-meta">
                    <Text strong>{group.name || `（未命名分類 ${index + 1}）`}</Text>
                    <Text type="secondary">{tagSummary(group.tags)}</Text>
                    {group.tags.length > 0 && (
                      <Text type="secondary">{summaryText(plans)}</Text>
                    )}
                  </div>
                </div>
              )
            })}
            {classification.unclassified.length > 0 && (
              <div className="auto-view-preview-row">
                <Tag color="orange">{classification.unclassified.length} 筆</Tag>
                <div className="auto-view-preview-meta">
                  <Text strong>{UNCLASSIFIED_VIEW_NAME}</Text>
                  <Text type="secondary">{tagSummary(classification.unclassified)}</Text>
                  <Text type="secondary">
                    {summaryText(
                      viewPlans.find((view) => view.viewKey === '__unclassified__')?.plans ?? [],
                    )}
                  </Text>
                </div>
              </div>
            )}
            {baStations.length > 0 && (
              <div className="auto-view-preview-row">
                <Tag color={baIcon ? 'green' : 'orange'}>{baStations.length} 筆</Tag>
                <div className="auto-view-preview-meta">
                  <Text strong>{BA_DISCONNECT_VIEW_NAME}</Text>
                  <Text type="secondary">{tagSummary(baStations)}</Text>
                  <Text type={baIcon ? 'secondary' : 'warning'}>
                    {baIcon
                      ? `固定使用「${baIcon.name}」，true 顯示告警；${summaryText(baPlans)}`
                      : '圖示庫找不到「路由器」，不會建立此 View，站點 Tag 也不會列入其他分類'}
                  </Text>
                </div>
              </div>
            )}
          </div>
        )}
        {classification.ambiguous.length > 0 && (
          <Alert
            type="info"
            showIcon
            title={`${classification.ambiguous.length} 個 Tag 同時符合多組`}
            description={`已依列表順序歸入第一組，例如：${classification.ambiguous
              .slice(0, 3)
              .map((item) => `${item.tag.name} → ${item.groupNames[0]}`)
              .join('、')}`}
          />
        )}
      </div>
    </Space>
  )
}
