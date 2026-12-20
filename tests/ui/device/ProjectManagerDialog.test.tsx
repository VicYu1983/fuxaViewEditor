// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
  ProjectManagerDialog,
  type ProjectManagerTab,
} from '../../../src/ui/device/ProjectManagerDialog'

function renderDialog(overrides: Partial<Parameters<typeof ProjectManagerDialog>[0]> = {}) {
  const onTabChange = vi.fn()
  const onCancel = vi.fn()
  const onOk = vi.fn()
  const props = {
    open: true,
    tab: 'devices' as ProjectManagerTab,
    onTabChange,
    okText: '儲存',
    footer: undefined,
    onOk,
    onCancel,
    width: 900,
    items: [
      { key: 'devices', label: '設備', children: <div>Devices content</div> },
      { key: 'floors', label: '樓層', children: <div>Floors content</div> },
      { key: 'tag-create', label: '批次建立 Tag', children: <div>Tag create content</div> },
      { key: 'tag-add', label: '批次加入 Tag', children: <div>Tag add content</div> },
      { key: 'ba-disconnect', label: 'BA 斷線', children: <div>BA content</div> },
    ],
    ...overrides,
  }
  render(<ProjectManagerDialog {...props} />)
  return props
}

describe('ProjectManagerDialog', () => {
  it('shows the active tab content and reports tab changes', () => {
    const props = renderDialog()

    expect(screen.getByText('專案管理')).toBeTruthy()
    expect(screen.getByText('Devices content')).toBeTruthy()

    fireEvent.click(screen.getByRole('tab', { name: '樓層' }))
    expect(props.onTabChange).toHaveBeenCalledWith('floors')

    fireEvent.click(screen.getByRole('tab', { name: 'BA 斷線' }))
    expect(props.onTabChange).toHaveBeenCalledWith('ba-disconnect')
  })

  it('falls back to the devices tab for unknown tab keys', () => {
    const props = renderDialog({
      items: [
        { key: 'devices', label: '設備', children: <div>Devices content</div> },
        { key: 'unexpected', label: '未知', children: <div>Unknown content</div> },
      ],
    })

    fireEvent.click(screen.getByRole('tab', { name: '未知' }))
    expect(props.onTabChange).toHaveBeenCalledWith('devices')
  })

  it('wires confirm and cancel callbacks', () => {
    const props = renderDialog()

    fireEvent.click(screen.getByRole('button', { name: /儲\s*存/ }))
    expect(props.onOk).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: /關\s*閉/ }))
    expect(props.onCancel).toHaveBeenCalledTimes(1)
  })
})
