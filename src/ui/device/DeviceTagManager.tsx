import { useMemo, useState } from 'react'
import { Button, Checkbox, Empty, Space, Typography } from 'antd'
import type { ManagedDeviceTag } from '../../domain/devices/readModbusDevices'
import { matchesTagQuery } from '../../domain/tags/search'
import { selectionState, toggleIds } from '../../domain/tags/selection'
import {
  readDeviceTagUpdate,
  type DeviceTagUpdate,
} from '../../features/devices/manageDeviceTags'
import { DeviceTagEditDialog } from './DeviceTagEditDialog'
import { DeviceTagMoveDialog, type DeviceTagMoveTarget } from './DeviceTagMoveDialog'
import { SelectAllCheckbox } from '../shared/SelectAllCheckbox'
import { TagSearchInput } from '../shared/TagSearchInput'

const { Text } = Typography

export interface DeviceTagManagerProps {
  sourceName: string
  tags: ManagedDeviceTag[]
  duplicateTagIds: Set<string>
  moveTargets: DeviceTagMoveTarget[]
  existingTags: Array<{ id: string; name: string }>
  onPrepareEdit: (tagId: string) => boolean
  onUpdateTag: (values: DeviceTagUpdate, tagId: string) => boolean
  onMoveTags: (targetId: string, tagIds: string[]) => boolean
  onDeleteTag: (tagId: string) => void
}

export function DeviceTagManager({
  sourceName,
  tags,
  duplicateTagIds,
  moveTargets,
  existingTags,
  onPrepareEdit,
  onUpdateTag,
  onMoveTags,
  onDeleteTag,
}: DeviceTagManagerProps) {
  const [search, setSearch] = useState('')
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [moveOpen, setMoveOpen] = useState(false)
  const [moveTargetId, setMoveTargetId] = useState('')
  const [editingId, setEditingId] = useState('')
  const [editInitialValues, setEditInitialValues] = useState<DeviceTagUpdate>()
  const [editOpen, setEditOpen] = useState(false)

  const filteredTags = useMemo(() => tags.filter((tag) => matchesTagQuery(
    [tag.name, tag.type, String(tag.address ?? ''), tag.memaddress, tag.floor],
    search,
  )), [search, tags])
  const selectedTags = useMemo(() => (
    tags.filter((tag) => selectedIds.includes(tag.id))
  ), [tags, selectedIds])
  const visibleSelection = useMemo(() => selectionState(
    filteredTags.map((tag) => tag.id),
    new Set(selectedIds),
  ), [filteredTags, selectedIds])

  function toggleTagSelection(tagId: string, checked: boolean) {
    setSelectedIds((current) => [...toggleIds(new Set(current), [tagId], checked)])
  }

  function toggleVisibleSelection(checked: boolean) {
    const visibleIds = filteredTags.map((tag) => tag.id)
    setSelectedIds((current) => [...toggleIds(new Set(current), visibleIds, checked)])
  }

  function openMoveDialog() {
    setMoveTargetId(moveTargets[0]?.id ?? '')
    setMoveOpen(true)
  }

  function confirmMove() {
    if (onMoveTags(moveTargetId, selectedTags.map((tag) => tag.id))) {
      setMoveOpen(false)
      setSelectedIds([])
    }
  }

  function openEditDialog(tagId: string) {
    const tag = tags.find((candidate) => candidate.id === tagId)
    if (!tag || !onPrepareEdit(tagId)) return
    setEditingId(tagId)
    setEditInitialValues(readDeviceTagUpdate(tag))
    setEditOpen(true)
  }

  function saveEdit(values: DeviceTagUpdate) {
    if (onUpdateTag(values, editingId)) setEditOpen(false)
  }

  function deleteTag(tagId: string) {
    onDeleteTag(tagId)
    setSelectedIds((current) => current.filter((id) => id !== tagId))
  }

  return (
    <>
      <section className="device-tag-manager" aria-label="所選設備的 Tag 清單">
        <div className="device-tag-manager-heading">
          <Text strong>設備 Tag</Text>
          <Text type="secondary">
            {filteredTags.length} / {tags.length} 個
          </Text>
        </div>
        <TagSearchInput
          ariaLabel="搜尋設備 Tag"
          placeholder="搜尋 Tag 名稱、位址、型別或群組"
          value={search}
          onChange={setSearch}
          className="device-tag-search"
        />
        <div className="device-tag-bulk-toolbar">
          <SelectAllCheckbox
            state={visibleSelection}
            onChange={toggleVisibleSelection}
          >
            全選可見 Tag
          </SelectAllCheckbox>
          <Button
            size="small"
            disabled={!selectedTags.length}
            onClick={openMoveDialog}
          >
            批次移動 Tag（{selectedTags.length}）
          </Button>
        </div>
        <div className="device-tag-list">
          {filteredTags.length ? filteredTags.map((tag) => (
            <div className="device-tag-row" key={tag.id}>
              <Checkbox
                aria-label={`選取 Tag ${tag.name}`}
                checked={selectedIds.includes(tag.id)}
                onChange={(event) => toggleTagSelection(tag.id, event.target.checked)}
              />
              <div className="device-tag-info">
                <Text strong ellipsis title={tag.name}>{tag.name}</Text>
                {duplicateTagIds.has(tag.id) && (
                  <Text type="danger">名稱重複，請修改 Tag 名稱</Text>
                )}
                <Text type="secondary" ellipsis title={`${tag.type} · ${tag.memaddress}`}>
                  {tag.type || '未設定型別'} · {tag.memaddress || '未設定區段'}
                </Text>
                <Text type="secondary">
                  位址 {tag.address === undefined || tag.address === null || tag.address === ''
                    ? '—'
                    : String(tag.address)}
                  {tag.floor ? ` · ${tag.floor}` : ''}
                </Text>
              </div>
              <Space size={4}>
                <Button size="small" onClick={() => openEditDialog(tag.id)}>
                  修改
                </Button>
                <Button size="small" danger onClick={() => deleteTag(tag.id)}>
                  刪除
                </Button>
              </Space>
            </div>
          )) : (
            <Empty
              image={Empty.PRESENTED_IMAGE_SIMPLE}
              description={tags.length ? '沒有符合搜尋條件的 Tag。' : '此設備尚無 Tag。'}
            />
          )}
        </div>
      </section>
      <DeviceTagMoveDialog
        open={moveOpen}
        sourceName={sourceName}
        tagCount={selectedTags.length}
        targets={moveTargets}
        targetId={moveTargetId}
        onTargetChange={setMoveTargetId}
        onConfirm={confirmMove}
        onCancel={() => setMoveOpen(false)}
      />
      <DeviceTagEditDialog
        open={editOpen}
        initialValues={editInitialValues}
        existingTags={existingTags}
        editingId={editingId}
        onSave={saveEdit}
        onCancel={() => setEditOpen(false)}
      />
    </>
  )
}
