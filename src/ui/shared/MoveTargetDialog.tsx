import type { CSSProperties, ReactNode } from 'react'
import { Modal, Select, Space, Typography } from 'antd'

const { Text } = Typography

export interface MoveTargetOption {
  value: string
  label: string
}

export interface MoveTargetDialogProps {
  open: boolean
  title: string
  okText: string
  width?: number
  okDisabled: boolean
  onCancel: () => void
  onOk: () => void
  description?: ReactNode
  targetAriaLabel: string
  targetPlaceholder?: string
  targetOptions: MoveTargetOption[]
  targetEmptyText?: string
  targetId: string
  onTargetChange: (value: string) => void
  targetSelectStyle?: CSSProperties
  targetSelectClassName?: string
  bodyClassName?: string
  note?: ReactNode
  children?: ReactNode
}

export function MoveTargetDialog({
  open,
  title,
  okText,
  width,
  okDisabled,
  onCancel,
  onOk,
  description,
  targetAriaLabel,
  targetPlaceholder,
  targetOptions,
  targetEmptyText,
  targetId,
  onTargetChange,
  targetSelectStyle,
  targetSelectClassName,
  bodyClassName,
  note,
  children,
}: MoveTargetDialogProps) {
  const showTargetSelect = targetOptions.length > 0 || !targetEmptyText
  const targetControl = showTargetSelect ? (
    <Select
      aria-label={targetAriaLabel}
      className={targetSelectClassName}
      style={targetSelectStyle}
      value={targetId || undefined}
      placeholder={targetPlaceholder}
      options={targetOptions}
      onChange={onTargetChange}
    />
  ) : (
    <Text type="secondary">{targetEmptyText}</Text>
  )
  const noteNode = note ? <Text type="secondary">{note}</Text> : null
  const content = bodyClassName ? (
    <Space orientation="vertical" className={bodyClassName}>
      {description}
      {targetControl}
      {children}
      {noteNode}
    </Space>
  ) : (
    <>
      {description}
      {targetControl}
      {children}
      {noteNode}
    </>
  )

  return (
    <Modal
      open={open}
      title={title}
      okText={okText}
      cancelText="取消"
      okButtonProps={{ disabled: okDisabled }}
      onCancel={onCancel}
      onOk={onOk}
      width={width}
      destroyOnHidden
    >
      {content}
    </Modal>
  )
}
