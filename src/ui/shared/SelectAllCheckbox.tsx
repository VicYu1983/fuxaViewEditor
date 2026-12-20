import type { ReactNode } from 'react'
import { Checkbox } from 'antd'
import type { SelectionState } from '../../domain/tags/selection'

export interface SelectAllCheckboxProps {
  state: SelectionState
  onChange: (checked: boolean) => void
  children: ReactNode
}

export function SelectAllCheckbox({ state, onChange, children }: SelectAllCheckboxProps) {
  return (
    <Checkbox
      checked={state.checked}
      indeterminate={state.indeterminate}
      disabled={state.disabled}
      onChange={(event) => onChange(event.target.checked)}
    >
      {children}
    </Checkbox>
  )
}
