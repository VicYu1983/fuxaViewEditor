import type { CSSProperties } from 'react'
import { Input } from 'antd'

export interface TagSearchInputProps {
  ariaLabel: string
  placeholder: string
  value: string
  onChange: (value: string) => void
  className?: string
  style?: CSSProperties
}

export function TagSearchInput({
  ariaLabel,
  placeholder,
  value,
  onChange,
  className,
  style,
}: TagSearchInputProps) {
  return (
    <Input
      aria-label={ariaLabel}
      allowClear
      placeholder={placeholder}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={className}
      style={style}
    />
  )
}
