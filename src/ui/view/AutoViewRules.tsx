import { Space, Typography } from 'antd'
import { DEFAULT_AUTO_VIEW_MAPPING, UNCLASSIFIED_VIEW_NAME } from '../../domain/views/autoViewMapping'
import { DEFAULT_AUTO_STATE_MAPPING } from '../../domain/views/autoViewStateMapping'

const { Text } = Typography

export function AutoViewRules() {
  return (
    <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      <div>
        <Text strong>分類對應表</Text>
        <div>
          <Text type="secondary">
            分類表固定寫在工具中，無法在此修改。Tag 名稱包含任一關鍵字即歸入該 View；多組同時符合時，依列表順序取第一組。未符合任何規則的 Tag 會集中到「{UNCLASSIFIED_VIEW_NAME}」。
          </Text>
        </div>
        <Space orientation="vertical" size={4} style={{ width: '100%', marginTop: 8 }}>
          {DEFAULT_AUTO_VIEW_MAPPING.map((group, index) => (
            <div key={group.name} style={{ display: 'flex', gap: 12 }}>
              <Text strong style={{ minWidth: 120 }}>{`${index + 1}. ${group.name}`}</Text>
              <Text type="secondary">{group.keywords.join('、')}</Text>
            </div>
          ))}
        </Space>
      </div>

      <div>
        <Text strong>狀態關鍵字對應表</Text>
        <div>
          <Text type="secondary">
            狀態表固定寫在工具中，無法在此修改。Tag 名稱結尾符合關鍵字時，會去掉關鍵字後依裝置名稱分組；多個狀態 Tag 搭配多狀態圖示組，單一 Tag 搭配正常／告警圖示組。`(NC)` 會自動反轉正常／告警狀態。
          </Text>
        </div>
        <Space orientation="vertical" size={4} style={{ width: '100%', marginTop: 8 }}>
          {DEFAULT_AUTO_STATE_MAPPING.map((group, index) => (
            <div key={group.state} style={{ display: 'flex', gap: 12 }}>
              <Text strong style={{ minWidth: 120 }}>{`${index + 1}. ${group.state}`}</Text>
              <Text type="secondary">{group.keywords.join('、')}</Text>
            </div>
          ))}
        </Space>
      </div>
    </Space>
  )
}
