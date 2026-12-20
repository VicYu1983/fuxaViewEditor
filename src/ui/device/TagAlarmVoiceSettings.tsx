import { InputNumber, Space, Typography } from 'antd'
import type { TagAlarmLevel } from '../../domain/alarms/manageTagAlarms'
import {
  VOICE_REPEAT_MAX,
  VOICE_REPEAT_MIN,
  type VoiceRepeatSettings,
} from '../../domain/config/voiceRepeat'
import { TAG_ALARM_LEVEL_OPTIONS } from './tagAlarmOptions'

const { Text } = Typography

export interface TagAlarmVoiceSettingsProps {
  values: VoiceRepeatSettings
  onChange: (level: TagAlarmLevel, value: unknown) => void
}

export function TagAlarmVoiceSettings({ values, onChange }: TagAlarmVoiceSettingsProps) {
  return (
    <section className="device-tag-manager" aria-label="語音播放次數設定">
      <div className="device-tag-manager-heading">
        <Text strong>語音播放次數</Text>
        <Text type="secondary">
          每個告警等級可設定 {VOICE_REPEAT_MIN}–{VOICE_REPEAT_MAX} 次，執行時由 voiceRepeat Tag 控制
        </Text>
      </div>
      <Space orientation="vertical" style={{ width: '100%' }}>
        {TAG_ALARM_LEVEL_OPTIONS.map(({ value, label }) => (
          <div className="device-tag-row" key={value}>
            <Text strong>{label}</Text>
            <InputNumber
              aria-label={`${label} 語音播放次數`}
              min={VOICE_REPEAT_MIN}
              max={VOICE_REPEAT_MAX}
              precision={0}
              value={values[value]}
              onChange={(next) => onChange(value, next)}
              style={{ width: 120 }}
            />
          </div>
        ))}
      </Space>
    </section>
  )
}
