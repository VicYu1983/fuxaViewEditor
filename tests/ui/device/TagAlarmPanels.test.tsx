// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { makeTag } from '../../helpers/uiFixtures'
import { TagAlarmTagList } from '../../../src/ui/device/TagAlarmTagList'
import { TagAlarmTargetSettings } from '../../../src/ui/device/TagAlarmTargetSettings'
import { TagAlarmVoiceSettings } from '../../../src/ui/device/TagAlarmVoiceSettings'
import type { FuxaViewSummary } from '../../../src/domain/config/types'

describe('TagAlarmVoiceSettings', () => {
  it('shows every alarm level and forwards numeric changes', () => {
    const onChange = vi.fn()
    render(
      <TagAlarmVoiceSettings
        values={{ highhigh: 1, high: 2, low: 3, info: 4 }}
        onChange={onChange}
      />,
    )

    expect(screen.getByText('語音播放次數')).toBeTruthy()
    expect((screen.getByLabelText('高 (High) 語音播放次數') as HTMLInputElement).value).toBe('2')
    fireEvent.change(screen.getByLabelText('高高 (High-High) 語音播放次數'), {
      target: { value: '5' },
    })
    expect(onChange).toHaveBeenLastCalledWith('highhigh', 5)
    expect(screen.getAllByRole('spinbutton')).toHaveLength(4)
  })
})

describe('TagAlarmTargetSettings', () => {
  const tag = makeTag()

  it('renders nothing without selected tags', () => {
    const { container } = render(
      <TagAlarmTargetSettings
        selectedTags={[]}
        tagViewOptions={new Map()}
        targetViewIds={{}}
        onChange={vi.fn()}
      />,
    )
    expect(container.innerHTML).toBe('')
  })

  it('shows per-tag target selects and warns when a tag is used by several views', () => {
    const viewsByTag = new Map<string, FuxaViewSummary[]>([
      ['tag-1', [
        { key: 'view-1', id: 'view-1', name: '1F' },
        { key: 'view-2', id: 'view-2', name: '2F' },
      ]],
    ])
    render(
      <TagAlarmTargetSettings
        selectedTags={[tag]}
        tagViewOptions={viewsByTag}
        targetViewIds={{ 'tag-1': 'view-2' }}
        onChange={vi.fn()}
      />,
    )

    expect(screen.getByText('PLC-A / Pump Run')).toBeTruthy()
    expect(screen.getByRole('combobox', { name: 'Pump Run 告警目標 View' })).toBeTruthy()
    expect(screen.getByText('部分 Tag 出現在多個 View，請指定告警觸發時要前往的頁面。')).toBeTruthy()
  })

  it('disables the target select and explains when no views contain the tag', () => {
    render(
      <TagAlarmTargetSettings
        selectedTags={[tag]}
        tagViewOptions={new Map()}
        targetViewIds={{}}
        onChange={vi.fn()}
      />,
    )

    const select = screen.getByRole('combobox', { name: 'Pump Run 告警目標 View' })
    expect((select as HTMLInputElement).disabled).toBe(true)
    expect(screen.getByText('此 Tag 尚未加入任何 View')).toBeTruthy()
    expect(screen.queryByText(/部分 Tag 出現在多個 View/)).toBeNull()
  })
})

describe('TagAlarmTagList', () => {
  const tag = makeTag()

  it('renders an empty state when there are no groups', () => {
    render(
      <TagAlarmTagList
        groups={[]}
        selectedTagIds={[]}
        alarmSettingsByTag={new Map()}
        closedAlarmTagIds={new Set()}
        alarmInversionByTag={new Map()}
        inversionDrafts={{}}
        voiceRepeats={{ highhigh: 1, high: 2, low: 3, info: 4 }}
        onToggleTag={vi.fn()}
        onToggleClosed={vi.fn()}
        onToggleInversion={vi.fn()}
      />,
    )

    expect(screen.getByText('沒有符合條件且已加入 View 的 Tag。')).toBeTruthy()
  })

  it('renders alarm settings and wires selection, close and inversion toggles', () => {
    const onToggleTag = vi.fn()
    const onToggleClosed = vi.fn()
    const onToggleInversion = vi.fn()
    render(
      <TagAlarmTagList
        groups={[{ floor: '1F', title: '1F', items: [tag] }]}
        selectedTagIds={['tag-1']}
        alarmSettingsByTag={new Map([['tag-1', [{ level: 'high', text: 'Pump alarm' }]]])}
        closedAlarmTagIds={new Set()}
        alarmInversionByTag={new Map([['tag-1', true]])}
        inversionDrafts={{}}
        voiceRepeats={{ highhigh: 1, high: 2, low: 3, info: 4 }}
        onToggleTag={onToggleTag}
        onToggleClosed={onToggleClosed}
        onToggleInversion={onToggleInversion}
      />,
    )

    expect(screen.getByText('1F · 1 個 Tag')).toBeTruthy()
    expect(screen.getByText('Address: 1')).toBeTruthy()
    expect(screen.getByText('Pump alarm')).toBeTruthy()
    expect(screen.getByText('高')).toBeTruthy()
    expect(screen.getByText('語音 2 次')).toBeTruthy()

    fireEvent.click(screen.getByRole('checkbox', { name: '選取 PLC-A／Pump Run' }))
    expect(onToggleTag).toHaveBeenCalledWith('tag-1', false)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Pump Run 關閉告警' }))
    expect(onToggleClosed).toHaveBeenCalledWith('tag-1', true)
    const inversion = screen.getByRole('checkbox', { name: 'Pump Run 反轉狀態' }) as HTMLInputElement
    expect(inversion.checked).toBe(true)
    fireEvent.click(inversion)
    expect(onToggleInversion).toHaveBeenCalledWith('tag-1', false)
  })

  it('shows closed and unconfigured states', () => {
    const { rerender } = render(
      <TagAlarmTagList
        groups={[{ floor: '1F', title: '1F', items: [tag] }]}
        selectedTagIds={[]}
        alarmSettingsByTag={new Map()}
        closedAlarmTagIds={new Set(['tag-1'])}
        alarmInversionByTag={new Map()}
        inversionDrafts={{ 'tag-1': true }}
        voiceRepeats={{ highhigh: 1, high: 1, low: 1, info: 1 }}
        onToggleTag={vi.fn()}
        onToggleClosed={vi.fn()}
        onToggleInversion={vi.fn()}
      />,
    )
    expect(screen.getByText('已關閉')).toBeTruthy()

    rerender(
      <TagAlarmTagList
        groups={[{ floor: '1F', title: '1F', items: [{ ...tag, type: 'number' }] }]}
        selectedTagIds={[]}
        alarmSettingsByTag={new Map()}
        closedAlarmTagIds={new Set()}
        alarmInversionByTag={new Map()}
        inversionDrafts={{}}
        voiceRepeats={{ highhigh: 1, high: 1, low: 1, info: 1 }}
        onToggleTag={vi.fn()}
        onToggleClosed={vi.fn()}
        onToggleInversion={vi.fn()}
      />,
    )
    expect(screen.getByText('未設定告警')).toBeTruthy()
    expect(screen.queryByRole('checkbox', { name: 'Pump Run 反轉狀態' })).toBeNull()
  })
})
