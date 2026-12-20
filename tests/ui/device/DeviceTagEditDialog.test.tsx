// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
  DeviceTagEditDialog,
  type DeviceTagEditDialogProps,
} from '../../../src/ui/device/DeviceTagEditDialog'
import type { DeviceTagUpdate } from '../../../src/features/devices/manageDeviceTags'

const INITIAL_VALUES: DeviceTagUpdate = {
  name: 'Pump Run',
  address: 1,
  type: 'Bool',
  memaddress: '000000',
  description: 'main pump',
  floor: '1F',
}

function renderDialog(overrides: Partial<DeviceTagEditDialogProps> = {}) {
  const onSave = vi.fn()
  const onCancel = vi.fn()
  const existingTags = [
    { id: 'tag-1', name: 'Pump Run' },
    { id: 'tag-2', name: 'Alarm Lamp' },
  ]
  render(
    <DeviceTagEditDialog
      open
      initialValues={INITIAL_VALUES}
      existingTags={existingTags}
      editingId="tag-1"
      onSave={onSave}
      onCancel={onCancel}
      {...overrides}
    />,
  )
  return { onSave, onCancel }
}

describe('DeviceTagEditDialog', () => {
  it('fills the form from initial values and saves changes', async () => {
    const { onSave } = renderDialog()

    expect((screen.getByLabelText('Tag 名稱') as HTMLInputElement).value).toBe('Pump Run')
    fireEvent.change(screen.getByLabelText('Tag 名稱'), { target: { value: 'Pump Run 2' } })
    fireEvent.change(screen.getByLabelText('備註'), { target: { value: 'updated' } })
    fireEvent.click(screen.getByRole('button', { name: /儲\s*存\s*Tag/ }))

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1))
    expect(onSave).toHaveBeenCalledWith({
      name: 'Pump Run 2',
      address: 1,
      type: 'Bool',
      memaddress: '000000',
      description: 'updated',
      floor: '1F',
    })
  })

  it('rejects a duplicate name from another tag and does not save', async () => {
    const { onSave } = renderDialog()

    fireEvent.change(screen.getByLabelText('Tag 名稱'), { target: { value: 'alarm lamp' } })
    fireEvent.click(screen.getByRole('button', { name: /儲\s*存\s*Tag/ }))

    expect(await screen.findByText('此名稱已被其他 Tag 使用。')).toBeTruthy()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('reports cancelled edits through onCancel', () => {
    const { onCancel } = renderDialog()

    fireEvent.click(screen.getByRole('button', { name: /取\s*消/ }))
    expect(onCancel).toHaveBeenCalledTimes(1)
  })
})
