import { Alert, Select, Space, Typography } from 'antd'
import type { FuxaViewSummary } from '../../domain/config/types'
import type { IndexedTag } from '../../domain/tags/index'

const { Text } = Typography

export interface TagAlarmTargetSettingsProps {
  selectedTags: readonly IndexedTag[]
  tagViewOptions: ReadonlyMap<string, FuxaViewSummary[]>
  targetViewIds: Readonly<Record<string, string>>
  onChange: (tagId: string, viewId: string) => void
}

export function TagAlarmTargetSettings({
  selectedTags,
  tagViewOptions,
  targetViewIds,
  onChange,
}: TagAlarmTargetSettingsProps) {
  if (selectedTags.length === 0) return null

  return (
    <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      <section className="device-tag-manager" aria-label="告警跳轉頁面設定">
        <div className="device-tag-manager-heading">
          <Text strong>告警動作目標頁面</Text>
          <Text type="secondary">每個 Tag 可指定不同頁面</Text>
        </div>
        <Space orientation="vertical" style={{ width: '100%' }}>
          {selectedTags.map((tag) => {
            const options = tagViewOptions.get(tag.id) ?? []
            return (
              <div className="device-tag-row" key={tag.id}>
                <Text strong ellipsis title={`${tag.deviceName} / ${tag.name}`}>
                  {tag.deviceName} / {tag.name}
                </Text>
                <Select
                  aria-label={`${tag.name} 告警目標 View`}
                  placeholder={options.length
                    ? '選擇告警時要前往的 View'
                    : '此 Tag 尚未加入任何 View'}
                  disabled={options.length === 0}
                  value={targetViewIds[tag.id] || undefined}
                  options={options.map((view) => ({
                    value: view.id,
                    label: view.name,
                  }))}
                  onChange={(viewId: string) => onChange(tag.id, viewId)}
                  style={{ minWidth: 240 }}
                />
              </div>
            )
          })}
        </Space>
      </section>
      {selectedTags.some((tag) => (tagViewOptions.get(tag.id) ?? []).length > 1) && (
        <Alert
          type="info"
          showIcon
          message="部分 Tag 出現在多個 View，請指定告警觸發時要前往的頁面。"
        />
      )}
    </Space>
  )
}
