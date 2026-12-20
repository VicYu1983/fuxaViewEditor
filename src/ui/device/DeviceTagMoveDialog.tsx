import { Typography } from 'antd'
import { MoveTargetDialog } from '../shared/MoveTargetDialog'

const { Text } = Typography

export interface DeviceTagMoveTarget {
  id: string
  name: string
}

export interface DeviceTagMoveDialogProps {
  open: boolean
  sourceName: string
  tagCount: number
  targets: DeviceTagMoveTarget[]
  targetId: string
  onTargetChange: (targetId: string) => void
  onConfirm: () => void
  onCancel: () => void
}

export function DeviceTagMoveDialog({
  open,
  sourceName,
  tagCount,
  targets,
  targetId,
  onTargetChange,
  onConfirm,
  onCancel,
}: DeviceTagMoveDialogProps) {
  return (
    <MoveTargetDialog
      open={open}
      title="批次移動 Tag"
      okText="移動"
      okDisabled={!targetId}
      onCancel={onCancel}
      onOk={onConfirm}
      description={(
        <Text>
          將 {tagCount} 個 Tag 從「{sourceName}」移動到：
        </Text>
      )}
      targetAriaLabel="目標設備"
      targetOptions={targets.map((device) => ({
        value: device.id,
        label: device.name,
      }))}
      targetEmptyText="沒有其他可用的 ModbusTCP 設備。"
      targetId={targetId}
      onTargetChange={onTargetChange}
      targetSelectClassName="device-tag-move-target"
      bodyClassName="device-tag-move-body"
      note="Tag ID 會保留；若名稱與現有 Tag 重複，會自動加上 _1、_2。"
    />
  )
}
