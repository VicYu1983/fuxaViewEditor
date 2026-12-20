import { useState } from 'react'
import { Button, Input, Radio, Space, Typography } from 'antd'
import { MAX_MULTI_STATE_COUNT } from '../../domain/icons/iconLibrary'
import { isIconDraftReady } from '../../domain/icons/iconDraft'

const { Text } = Typography

export interface MultiStateIconDraft {
  name: string
  file: File | null
}

export type IconLibraryType = 'single' | 'pair' | 'multi-state'

export interface IconAddDraft {
  name: string
  type: IconLibraryType
  singleFile: File | null
  normalFile: File | null
  alarmFile: File | null
  multiStateDrafts: MultiStateIconDraft[]
}

export interface IconAddFormProps {
  canEdit: boolean
  /** Resolves true when the icon was added; the form is cleared only on success. */
  onAddIcon: (draft: IconAddDraft) => Promise<boolean>
}

const EMPTY_MULTI_STATE_DRAFTS: MultiStateIconDraft[] = [{ name: '', file: null }]

export function IconAddForm({ canEdit, onAddIcon }: IconAddFormProps) {
  const [iconName, setIconName] = useState('')
  const [iconType, setIconType] = useState<IconLibraryType>('single')
  const [singleIconFile, setSingleIconFile] = useState<File | null>(null)
  const [normalIconFile, setNormalIconFile] = useState<File | null>(null)
  const [alarmIconFile, setAlarmIconFile] = useState<File | null>(null)
  const [multiStateDrafts, setMultiStateDrafts] = useState<MultiStateIconDraft[]>(
    EMPTY_MULTI_STATE_DRAFTS,
  )

  async function handleAdd() {
    let added: boolean | undefined
    try {
      added = await onAddIcon({
        name: iconName,
        type: iconType,
        singleFile: singleIconFile,
        normalFile: normalIconFile,
        alarmFile: alarmIconFile,
        multiStateDrafts,
      })
    } catch {
      // Add failures are reported by the parent through onAddIcon.
      return
    }
    if (!added) return
    setIconName('')
    setSingleIconFile(null)
    setNormalIconFile(null)
    setAlarmIconFile(null)
    setMultiStateDrafts(EMPTY_MULTI_STATE_DRAFTS)
  }

  return (
    <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      <Space wrap>
        <Input
          aria-label="圖示名稱（必填）"
          placeholder="圖示名稱（必填）"
          maxLength={120}
          value={iconName}
          onChange={(event) => setIconName(event.target.value)}
        />
        <Radio.Group
          aria-label="圖示類型"
          value={iconType}
          onChange={(event) => setIconType(event.target.value)}
          options={[
            { label: '一般圖示', value: 'single' },
            { label: '正常／告警圖示組', value: 'pair' },
            { label: '多狀態圖示組', value: 'multi-state' },
          ]}
        />
      </Space>
      {!iconName.trim() && (
        <Text type="secondary">請先輸入圖示名稱，才能新增至圖示庫。</Text>
      )}
      {iconType === 'single' ? (
        <label className="icon-file-field">
          一般圖示圖片
          <input
            type="file"
            accept="image/png,image/jpeg,image/gif"
            onChange={(event) => setSingleIconFile(event.target.files?.[0] ?? null)}
          />
        </label>
      ) : iconType === 'pair' ? (
        <Space wrap>
          <label className="icon-file-field">
            正常狀態圖片
            <input
              type="file"
              accept="image/png,image/jpeg,image/gif"
              onChange={(event) => setNormalIconFile(event.target.files?.[0] ?? null)}
            />
          </label>
          <label className="icon-file-field">
            告警狀態圖片
            <input
              type="file"
              accept="image/png,image/jpeg,image/gif"
              onChange={(event) => setAlarmIconFile(event.target.files?.[0] ?? null)}
            />
          </label>
        </Space>
      ) : (
        <Space orientation="vertical" className="icon-state-draft-list">
          <label className="icon-file-field">
            預設／正常狀態圖片
            <input
              type="file"
              accept="image/png,image/jpeg,image/gif"
              onChange={(event) => setNormalIconFile(event.target.files?.[0] ?? null)}
            />
          </label>
          <Text type="secondary">狀態依列表順序設定優先權，第一項優先權最高；最多 {MAX_MULTI_STATE_COUNT} 項。</Text>
          {multiStateDrafts.map((state, index) => (
            <Space key={`state-draft-${index}`} wrap>
              <Text>優先 {index + 1}</Text>
              <Input
                aria-label={`狀態 ${index + 1} 名稱`}
                placeholder="狀態名稱"
                maxLength={80}
                value={state.name}
                onChange={(event) => setMultiStateDrafts((current) => current.map(
                  (candidate, candidateIndex) => candidateIndex === index
                    ? { ...candidate, name: event.target.value }
                    : candidate,
                ))}
              />
              <label className="icon-file-field">
                狀態圖片
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/gif"
                  onChange={(event) => setMultiStateDrafts((current) => current.map(
                    (candidate, candidateIndex) => candidateIndex === index
                      ? { ...candidate, file: event.target.files?.[0] ?? null }
                      : candidate,
                  ))}
                />
              </label>
              <Button
                aria-label={`狀態 ${index + 1} 上移`}
                disabled={index === 0}
                onClick={() => setMultiStateDrafts((current) => {
                  const next = [...current]
                  ;[next[index - 1], next[index]] = [next[index]!, next[index - 1]!]
                  return next
                })}
              >
                上移
              </Button>
              <Button
                aria-label={`狀態 ${index + 1} 下移`}
                disabled={index === multiStateDrafts.length - 1}
                onClick={() => setMultiStateDrafts((current) => {
                  const next = [...current]
                  ;[next[index], next[index + 1]] = [next[index + 1]!, next[index]!]
                  return next
                })}
              >
                下移
              </Button>
              <Button
                danger
                disabled={multiStateDrafts.length <= 1}
                onClick={() => setMultiStateDrafts((current) =>
                  current.filter((_candidate, candidateIndex) => candidateIndex !== index))}
              >
                移除
              </Button>
            </Space>
          ))}
          <Button
            disabled={multiStateDrafts.length >= MAX_MULTI_STATE_COUNT}
            onClick={() => setMultiStateDrafts((current) => [...current, { name: '', file: null }])}
          >
            新增狀態
          </Button>
        </Space>
      )}
      <Button
        type="primary"
        disabled={!isIconDraftReady({
          name: iconName,
          type: iconType,
          singleFile: singleIconFile,
          normalFile: normalIconFile,
          alarmFile: alarmIconFile,
          multiStateDrafts,
        }, canEdit)}
        onClick={() => void handleAdd()}
      >
        新增至圖示庫
      </Button>
    </Space>
  )
}
