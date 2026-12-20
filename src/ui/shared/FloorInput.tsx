import { useState } from 'react'
import { Input } from 'antd'
import { normalizeFloor } from '../../domain/tags/floor'

export interface FloorInputProps {
  ariaLabel: string
  value: string
  placeholder?: string
  onCommit: (value: string) => void
}

export function FloorInput({ ariaLabel, value, placeholder, onCommit }: FloorInputProps) {
  const [draft, setDraft] = useState(value)
  const [previousValue, setPreviousValue] = useState(value)

  if (value !== previousValue) {
    setPreviousValue(value)
    setDraft(value)
  }

  return (
    <Input
      aria-label={ariaLabel}
      value={draft}
      placeholder={placeholder}
      onPressEnter={(event) => event.currentTarget.blur()}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={(event) => {
        const raw = event.currentTarget.value
        const normalized = normalizeFloor(raw)
        setDraft(normalized)
        if (normalized !== value || raw.trim() !== normalized) {
          onCommit(normalized)
        }
      }}
    />
  )
}
