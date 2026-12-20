import { Checkbox, Empty, Tag, Typography } from 'antd'
import type { TagAlarmSetting } from '../../domain/alarms/readTagAlarms'
import type { VoiceRepeatSettings } from '../../domain/config/voiceRepeat'
import type { FloorGroup } from '../../domain/tags/floor'
import { isBooleanTag, type IndexedTag } from '../../domain/tags/index'
import { TAG_ALARM_LEVEL_LABELS } from './tagAlarmOptions'

const { Text } = Typography

export interface TagAlarmTagListProps {
  groups: FloorGroup<IndexedTag>[]
  selectedTagIds: readonly string[]
  alarmSettingsByTag: ReadonlyMap<string, TagAlarmSetting[]>
  closedAlarmTagIds: ReadonlySet<string>
  alarmInversionByTag: ReadonlyMap<string, boolean>
  inversionDrafts: Readonly<Record<string, boolean>>
  voiceRepeats: VoiceRepeatSettings
  onToggleTag: (tagId: string, checked: boolean) => void
  onToggleClosed: (tagId: string, checked: boolean) => void
  onToggleInversion: (tagId: string, checked: boolean) => void
}

export function TagAlarmTagList({
  groups,
  selectedTagIds,
  alarmSettingsByTag,
  closedAlarmTagIds,
  alarmInversionByTag,
  inversionDrafts,
  voiceRepeats,
  onToggleTag,
  onToggleClosed,
  onToggleInversion,
}: TagAlarmTagListProps) {
  return (
    <div className="floor-tag-list alarm-tag-list" role="group" aria-label="告警 Tag 清單">
      {groups.length ? groups.map((group) => (
        <section className="floor-tag-group" key={group.floor || 'all'}>
          {group.title && (
            <div className="floor-tag-group-title">
              {group.title} · {group.items.length} 個 Tag
            </div>
          )}
          {group.items.map((tag) => (
            <div className="alarm-tag-row" key={tag.id}>
              <Checkbox
                aria-label={`選取 ${tag.deviceName}／${tag.name}`}
                checked={selectedTagIds.includes(tag.id)}
                onChange={(event) => onToggleTag(tag.id, event.target.checked)}
              />
              <span className="floor-tag-name" title={tag.name}>{tag.name}</span>
              <Text className="floor-tag-device" type="secondary" title={tag.deviceName}>
                {tag.deviceName}
              </Text>
              <Text
                className="floor-tag-address"
                type="secondary"
                title={`Address: ${String(tag.record.address ?? '未設定')}`}
              >
                Address: {String(tag.record.address ?? '未設定')}
              </Text>
              <div className="alarm-tag-controls">
                {(alarmSettingsByTag.has(tag.id) || closedAlarmTagIds.has(tag.id)) && (
                  <Checkbox
                    aria-label={`${tag.name} 關閉告警`}
                    title="關閉後保留告警設定，取消勾選即可重新開啟"
                    checked={closedAlarmTagIds.has(tag.id)}
                    onChange={(event) => onToggleClosed(tag.id, event.target.checked)}
                  >
                    關閉
                  </Checkbox>
                )}
                {isBooleanTag(tag) && (
                  <Checkbox
                    aria-label={`${tag.name} 反轉狀態`}
                    title="啟用中的告警條件由 Tag 值 1 改為 0"
                    checked={alarmInversionByTag.get(tag.id)
                      ?? inversionDrafts[tag.id]
                      ?? false}
                    onChange={(event) => onToggleInversion(tag.id, event.target.checked)}
                  >
                    反轉狀態
                  </Checkbox>
                )}
              </div>
              <div className="alarm-tag-settings" aria-label={`${tag.name} 已設定告警`}>
                {alarmSettingsByTag.get(tag.id)?.length ? (
                  alarmSettingsByTag.get(tag.id)?.map(({ level, text }, index) => (
                    <div className="alarm-tag-setting" key={`${level}-${index}`}>
                      <Tag>{TAG_ALARM_LEVEL_LABELS[level]}</Tag>
                      <Text
                        type="secondary"
                        ellipsis={{ tooltip: text || '未設定告警文字' }}
                      >
                        {text || '未設定告警文字'}
                      </Text>
                      <Text type="secondary">語音 {voiceRepeats[level]} 次</Text>
                    </div>
                  ))
                ) : closedAlarmTagIds.has(tag.id) ? (
                  <Text type="secondary">已關閉</Text>
                ) : (
                  <Text type="secondary">未設定告警</Text>
                )}
              </div>
            </div>
          ))}
        </section>
      )) : (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="沒有符合條件且已加入 View 的 Tag。"
        />
      )}
    </div>
  )
}
