import { Typography } from 'antd'
import type { ViewTargetOption } from '../../domain/views/viewTargetOptions'
import { MoveTargetDialog } from '../shared/MoveTargetDialog'

const { Text } = Typography

interface ComponentMoveDialogProps {
  open: boolean
  targetOptions: ViewTargetOption[]
  targetId: string
  onTargetChange: (value: string) => void
  onCancel: () => void
  onOk: () => void
}

export function ComponentMoveDialog({
  open,
  targetOptions,
  targetId,
  onTargetChange,
  onCancel,
  onOk,
}: ComponentMoveDialogProps) {
  return (
    <MoveTargetDialog
      open={open}
      title="移動元件至 View"
      okText="移動"
      okDisabled={!targetId}
      onCancel={onCancel}
      onOk={onOk}
      description={(
        <Text type="secondary">
          選擇要移入此元件的目標 View；元件會從目前 View 移除。
        </Text>
      )}
      targetAriaLabel="移動至 View"
      targetPlaceholder="選擇目標 View"
      targetOptions={targetOptions}
      targetId={targetId}
      onTargetChange={onTargetChange}
      targetSelectStyle={{ marginTop: 16, width: '100%' }}
    />
  )
}
