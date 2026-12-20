import { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from 'react'
import { Alert, Button, Input, Select, Space, Typography } from 'antd'
import type { FuxaViewSummary, ParsedFuxaConfig } from '../../domain/config/types'
import type { ExportViewModel } from '../../domain/config/prepareFuxaConfigExport'
import { parseUpdatedConfig } from '../../app/lib/parseUpdatedConfig'
import { buildTagViewOptions } from '../../domain/tags/tagViews'
import type { IndexedTag } from '../../domain/tags/index'
import { groupByFloor } from '../../domain/tags/floor'
import { matchesTagQuery } from '../../domain/tags/search'
import { selectionState, toggleIds } from '../../domain/tags/selection'
import {
  readAlarmInversionByTag,
  readAlarmSettingsByTag,
  readClosedAlarmTagIds,
} from '../../domain/alarms/readTagAlarms'
import {
  applyTagAlarms,
  setTagAlarmClosed,
  updateExistingTagAlarmTexts,
  updateTagAlarmInversion,
  type TagAlarmLevel,
} from '../../domain/alarms/manageTagAlarms'
import {
  areAlarmTargetsMissing,
  autoAlarmTargetViewId,
  buildTagAlarmDrafts,
  canSubmitTagAlarms,
  selectAlarmTags,
} from '../../domain/alarms/tagAlarmForm'
import {
  needsVoiceBridgeUpdate,
  updateVoiceBridge,
} from '../../domain/config/prepareFuxaConfigExport'
import {
  defaultVoiceRepeatSettings,
  getVoiceRepeatSettings,
  normalizeVoiceRepeat,
  saveVoiceRepeatSettings,
} from '../../domain/config/voiceRepeat'
import { SelectAllCheckbox } from '../shared/SelectAllCheckbox'
import { TagSearchInput } from '../shared/TagSearchInput'
import { runEdit } from '../shared/runEdit'
import { TagAlarmTagList } from './TagAlarmTagList'
import { TagAlarmTargetSettings } from './TagAlarmTargetSettings'
import { TagAlarmVoiceSettings } from './TagAlarmVoiceSettings'
import { DEFAULT_ALARM_TEXT, TAG_ALARM_LEVEL_OPTIONS } from './tagAlarmOptions'

const { Text } = Typography

export type TagAlarmNoticeType = 'success' | 'info' | 'warning' | 'error'

export interface TagAlarmStatus {
  selectedCount: number
  canSubmit: boolean
}

export interface TagAlarmsTabHandle {
  submit: () => void
}

export interface TagAlarmsTabProps {
  config: ParsedFuxaConfig | null
  tags: IndexedTag[]
  models: Map<string, ExportViewModel>
  onDocumentEdit: (document: ParsedFuxaConfig) => void
  onNotify: (type: TagAlarmNoticeType, content: string) => void
  onStatusChange: (status: TagAlarmStatus) => void
}

export const TagAlarmsTab = forwardRef<TagAlarmsTabHandle, TagAlarmsTabProps>(
  function TagAlarmsTab({
    config,
    tags,
    models,
    onDocumentEdit,
    onNotify,
    onStatusChange,
  }, ref) {
    const [tagAlarmTagIds, setTagAlarmTagIds] = useState<string[]>([])
    const [tagAlarmInversionDrafts, setTagAlarmInversionDrafts] = useState<Record<string, boolean>>({})
    const [tagAlarmSearch, setTagAlarmSearch] = useState('')
    const [tagAlarmText, setTagAlarmText] = useState(DEFAULT_ALARM_TEXT)
    const [tagAlarmLevel, setTagAlarmLevel] = useState<TagAlarmLevel>('highhigh')
    const [tagAlarmTargetViewIds, setTagAlarmTargetViewIds] = useState<Record<string, string>>({})

    const tagViewOptions = useMemo(
      () => config ? buildTagViewOptions(config, models) : new Map<string, FuxaViewSummary[]>(),
      [config, models],
    )
    const selectedAlarmTags = selectAlarmTags(tags, tagAlarmTagIds)
    const selectableAlarmTags = useMemo(
      () => tags.filter((tag) => tagViewOptions.has(tag.id)),
      [tagViewOptions, tags],
    )
    const alarmSettingsByTag = useMemo(
      () => readAlarmSettingsByTag(config?.rawConfig.alarms),
      [config],
    )
    const tagAlarmVoiceRepeats = useMemo(
      () => (config ? getVoiceRepeatSettings(config.rawConfig) : defaultVoiceRepeatSettings()),
      [config],
    )
    const alarmInversionByTag = useMemo(
      () => readAlarmInversionByTag(config?.rawConfig.alarms),
      [config],
    )
    const closedAlarmTagIds = useMemo(
      () => readClosedAlarmTagIds(config?.rawConfig.alarms),
      [config],
    )
    const filteredAlarmTags = useMemo(() => selectableAlarmTags.filter((tag) => matchesTagQuery(
      [tag.deviceName, tag.name, tag.type, tag.memaddress, tag.id, tag.floor],
      tagAlarmSearch,
    )), [selectableAlarmTags, tagAlarmSearch])
    const alarmTagGroups = useMemo(
      () => groupByFloor(filteredAlarmTags, (tag) => tag.floor),
      [filteredAlarmTags],
    )
    const visibleSelection = useMemo(() => selectionState(
      filteredAlarmTags.map((tag) => tag.id),
      new Set(tagAlarmTagIds),
    ), [filteredAlarmTags, tagAlarmTagIds])
    const tagAlarmTargetsMissing = areAlarmTargetsMissing(
      selectedAlarmTags,
      tagAlarmTagIds.length,
      tagViewOptions,
      tagAlarmTargetViewIds,
    )
    const tagsWithoutViewCount = tags.filter((tag) => !tagViewOptions.has(tag.id)).length
    const canSubmit = canSubmitTagAlarms(
      tagAlarmTagIds.length,
      tagAlarmText,
      tagAlarmTargetsMissing,
    )

    useEffect(() => {
      onStatusChange({ selectedCount: tagAlarmTagIds.length, canSubmit })
    }, [canSubmit, onStatusChange, tagAlarmTagIds.length])

    function toggleVisibleAlarmTags(checked: boolean) {
      const visibleIds = filteredAlarmTags.map((tag) => tag.id)
      setTagAlarmTagIds((current) => [...toggleIds(new Set(current), visibleIds, checked)])
      if (checked) {
        setTagAlarmTargetViewIds((current) => {
          const next = { ...current }
          for (const tag of filteredAlarmTags) {
            const autoViewId = autoAlarmTargetViewId(tagViewOptions.get(tag.id))
            if (autoViewId) next[tag.id] = autoViewId
          }
          return next
        })
      }
    }

    function toggleAlarmTag(tagId: string, checked: boolean) {
      setTagAlarmTagIds((current) => [...toggleIds(new Set(current), [tagId], checked)])
      if (checked) {
        setTagAlarmTargetViewIds((current) => ({
          ...current,
          [tagId]: autoAlarmTargetViewId(tagViewOptions.get(tagId)),
        }))
      }
    }

    function handleToggleAlarmTagInversion(tagId: string, inverted: boolean) {
      if (!config) return
      if (!alarmSettingsByTag.has(tagId)) {
        setTagAlarmInversionDrafts((current) => ({ ...current, [tagId]: inverted }))
        return
      }

      runEdit(() => {
        const result = updateTagAlarmInversion(config.rawConfig, tagId, inverted)
        if (!result.updated) return
        onDocumentEdit(parseUpdatedConfig(result.config, config))
        setTagAlarmInversionDrafts((current) => {
          const next = { ...current }
          delete next[tagId]
          return next
        })
        onNotify('success', `已更新 Tag「${tags.find((tag) => tag.id === tagId)?.name ?? tagId}」的告警狀態。`)
      }, (detail) => onNotify('error', `更新告警狀態失敗：${detail}`))
    }

    function handleToggleAlarmTagClosed(tagId: string, closed: boolean) {
      if (!config) return
      runEdit(() => {
        const result = setTagAlarmClosed(config.rawConfig, tagId, closed)
        if (!result.updated) return
        onDocumentEdit(parseUpdatedConfig(result.config, config))
        onNotify(
          'success',
          `已${closed ? '關閉' : '開啟'} Tag「${tags.find((tag) => tag.id === tagId)?.name ?? tagId}」的告警。`,
        )
      }, (detail) => onNotify('error', `更新告警開關失敗：${detail}`))
    }

    function handleVoiceRepeatChange(level: TagAlarmLevel, value: unknown) {
      if (!config) return
      const next = normalizeVoiceRepeat(value)
      runEdit(() => {
        const updated = saveVoiceRepeatSettings(config.rawConfig, {
          ...tagAlarmVoiceRepeats,
          [level]: next,
        })
        onDocumentEdit(parseUpdatedConfig(updated, config))
      }, (detail) => onNotify('error', `更新語音播放次數失敗：${detail}`))
    }

    function submit() {
      if (!config) return
      if (!tagAlarmTagIds.length) {
        onNotify('warning', '請至少選擇一個 Tag。')
        return
      }
      if (!tagAlarmText.trim()) {
        onNotify('warning', '請輸入告警文字。')
        return
      }
      if (tagAlarmTargetsMissing) {
        onNotify('warning', '請為每個 Tag 選擇告警動作要前往的 View。')
        return
      }

      runEdit(() => {
        const result = applyTagAlarms(
          config.rawConfig,
          buildTagAlarmDrafts(selectedAlarmTags, {
            text: tagAlarmText,
            level: tagAlarmLevel,
            inversionByTag: alarmInversionByTag,
            inversionDrafts: tagAlarmInversionDrafts,
            targetViewIds: tagAlarmTargetViewIds,
          }),
        )
        onDocumentEdit(parseUpdatedConfig(result.config, config))
        onNotify(
          'success',
          `已設定 ${result.created + result.updated} 個告警（新增 ${result.created} 個、更新 ${result.updated} 個）。`,
        )
      }, (detail) => onNotify('error', `批次設定告警失敗：${detail}`))
    }

    function handleQuickSetAlarmTexts() {
      if (!config) return
      runEdit(() => {
        const result = updateExistingTagAlarmTexts(
          config.rawConfig,
          new Map(tags.map((tag) => [tag.id, tag.name])),
        )
        const voiceBridgeNeedsUpdate = needsVoiceBridgeUpdate(result.config)
        if (!result.updated && !result.toastMessagesAdded && !voiceBridgeNeedsUpdate) {
          onNotify('info', '告警文字、toastMessage 與語音觸發設定都已是最新狀態。')
          return
        }
        updateVoiceBridge(result.config)
        onDocumentEdit(parseUpdatedConfig(result.config, config))
        onNotify(
          'success',
          `已更新 ${result.updated} 筆告警，新增 ${result.toastMessagesAdded} 個 toastMessage，並同步語音觸發設定。`,
        )
      }, (detail) => onNotify('error', `快速更新告警文字失敗：${detail}`))
    }

    useImperativeHandle(ref, () => ({ submit }))

    return (
      <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
        <Space align="center" wrap style={{ width: '100%', justifyContent: 'space-between' }}>
          <Text type="secondary">
            多選要設定的 Tag，告警文字與等級會套用至全部選取項目。布林 Tag 可反轉告警狀態（由 1 改為 0），告警觸發時會跳轉至指定 View。
          </Text>
          <Button
            disabled={alarmSettingsByTag.size === 0}
            onClick={handleQuickSetAlarmTexts}
            title="將所有已啟用告警的文字更新為 Tag 名稱"
          >
            快速設定
          </Button>
        </Space>
        {tagsWithoutViewCount > 0 && (
          <Alert
            type="info"
            showIcon
            message={`${tagsWithoutViewCount} 個尚未在任何 View 使用的 Tag 不列入選項，因為沒有可跳轉的 Tag 頁面。`}
          />
        )}
        <TagSearchInput
          ariaLabel="搜尋告警 Tag"
          placeholder="搜尋設備、Tag、型別、ID 或群組"
          value={tagAlarmSearch}
          onChange={setTagAlarmSearch}
          style={{ margin: '12px 0' }}
        />
        <div className="floor-manager-toolbar">
          <Text type="secondary">
            {selectableAlarmTags.length} 個可設定 Tag · 已選 {tagAlarmTagIds.length} 個
          </Text>
        </div>
        <div className="floor-bulk-toolbar">
          <SelectAllCheckbox
            state={visibleSelection}
            onChange={toggleVisibleAlarmTags}
          >
            全選可見 Tag
          </SelectAllCheckbox>
        </div>
        <TagAlarmTagList
          groups={alarmTagGroups}
          selectedTagIds={tagAlarmTagIds}
          alarmSettingsByTag={alarmSettingsByTag}
          closedAlarmTagIds={closedAlarmTagIds}
          alarmInversionByTag={alarmInversionByTag}
          inversionDrafts={tagAlarmInversionDrafts}
          voiceRepeats={tagAlarmVoiceRepeats}
          onToggleTag={toggleAlarmTag}
          onToggleClosed={handleToggleAlarmTagClosed}
          onToggleInversion={handleToggleAlarmTagInversion}
        />
        <label>
          告警文字（套用至所有選取 Tag）
          <Input
            aria-label="批次告警文字"
            maxLength={120}
            value={tagAlarmText}
            onChange={(event) => setTagAlarmText(event.target.value)}
          />
        </label>
        <label>
          告警等級（套用至所有選取 Tag）
          <Select
            aria-label="批次告警等級"
            value={tagAlarmLevel}
            options={TAG_ALARM_LEVEL_OPTIONS}
            onChange={setTagAlarmLevel}
          />
        </label>
        <TagAlarmVoiceSettings
          values={tagAlarmVoiceRepeats}
          onChange={handleVoiceRepeatChange}
        />
        <TagAlarmTargetSettings
          selectedTags={selectedAlarmTags}
          tagViewOptions={tagViewOptions}
          targetViewIds={tagAlarmTargetViewIds}
          onChange={(tagId, viewId) => setTagAlarmTargetViewIds((current) => ({
            ...current,
            [tagId]: viewId,
          }))}
        />
      </Space>
    )
  },
)
