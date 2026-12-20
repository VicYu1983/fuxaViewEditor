import type { CSSProperties } from 'react'
import { InputNumber, Typography } from 'antd'

const { Text } = Typography

export interface NumberFieldProps {
  label: string
  ariaLabel?: string
  value: number
  min?: number
  max?: number
  step?: number
  precision?: number
  addonAfter?: string
  style?: CSSProperties
  onChange: (value: number) => void
}

export function NumberField({
  label,
  ariaLabel,
  value,
  min,
  max,
  step,
  precision,
  addonAfter,
  style,
  onChange,
}: NumberFieldProps) {
  return (
    <label>
      <Text>{label}</Text>
      <InputNumber
        aria-label={ariaLabel ?? label}
        min={min}
        max={max}
        step={step}
        precision={precision}
        addonAfter={addonAfter}
        value={value}
        onChange={(next) => {
          if (next !== null) onChange(next)
        }}
        style={style}
      />
    </label>
  )
}
