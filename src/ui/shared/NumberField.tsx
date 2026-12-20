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
  suffix?: string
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
  suffix,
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
        suffix={suffix}
        value={value}
        onChange={(next) => {
          if (next !== null) onChange(next)
        }}
        style={style}
      />
    </label>
  )
}
