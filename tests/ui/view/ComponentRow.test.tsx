// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { IconLibraryEntry } from '../../../src/domain/icons/iconLibrary'
import type { IndexedTag } from '../../../src/domain/tags/index'
import type { GeneratedComponent } from '../../../src/domain/svg/validateGeneratedView'
import { ComponentRow, type ComponentRowProps } from '../../../src/ui/view/ComponentRow'

const asset = {
  id: 'asset',
  mimeType: 'image/png' as const,
  dataUrl: 'data:image/png;base64,AAAA',
}

const tags: IndexedTag[] = [
  {
    id: 't1',
    name: 'Pump 1',
    type: 'Bool',
    memaddress: '000000',
    deviceId: 'd1',
    deviceName: 'PLC',
    floor: '1F',
    record: { id: 't1', name: 'Pump 1' },
  },
  {
    id: 't2',
    name: 'Tank Level',
    type: 'Word',
    memaddress: '400001',
    deviceId: 'd1',
    deviceName: 'PLC',
    floor: '1F',
    record: { id: 't2', name: 'Tank Level' },
  },
]

const iconLibrary: IconLibraryEntry[] = [
  {
    id: 'icon1',
    name: 'Fan',
    mimeType: 'image/png',
    dataUrl: 'data:image/png;base64,AAAA',
  },
  {
    id: 'pair1',
    name: 'Pump',
    type: 'pair',
    normal: { ...asset, id: 'pair-normal' },
    alarm: { ...asset, id: 'pair-alarm' },
  },
  {
    id: 'multi1',
    name: 'Tank',
    type: 'multi-state',
    normal: { ...asset, id: 'multi-normal' },
    states: [
      { key: 'normal', name: '正常', asset: { ...asset, id: 'state-normal' } },
      { key: 'alarm', name: '告警', asset: { ...asset, id: 'state-alarm' } },
    ],
  },
]

function makeComponent(overrides: Partial<GeneratedComponent> = {}): GeneratedComponent {
  return {
    key: 'component-1',
    seq: 1,
    tagId: 't1',
    label: 'Pump 1',
    template: 'rect',
    shapeId: 'shape-1',
    labelId: 'label-1',
    managed: true,
    ...overrides,
  }
}

function makeProps(overrides: Partial<ComponentRowProps> = {}): ComponentRowProps {
  return {
    viewId: 'view-1',
    component: makeComponent(),
    tags,
    iconLibrary,
    canMoveUp: false,
    canMoveDown: false,
    onUpdateComponent: vi.fn(),
    onUpdateGraphic: vi.fn(),
    onUpdateMultiStateBinding: vi.fn(),
    onMoveComponent: vi.fn(),
    onOpenComponentMove: vi.fn(),
    onRemoveComponent: vi.fn(),
    ...overrides,
  }
}

function renderRow(overrides: Partial<ComponentRowProps> = {}) {
  const props = makeProps(overrides)
  render(<ComponentRow {...props} />)
  return props
}

describe('ComponentRow', () => {
  it('renders label, palette and action controls with callbacks', () => {
    const props = renderRow()

    const labelInput = screen.getByLabelText('元件標籤') as HTMLInputElement
    expect(labelInput.value).toBe('Pump 1')
    fireEvent.change(labelInput, { target: { value: 'Pump 2' } })
    expect(props.onUpdateComponent).toHaveBeenCalledWith(
      'view-1',
      'component-1',
      { label: 'Pump 2' },
    )

    fireEvent.click(screen.getByRole('button', { name: '移動 Pump 1 至其他 View' }))
    expect(props.onOpenComponentMove).toHaveBeenCalledWith('view-1', 'component-1')
    fireEvent.click(screen.getByRole('button', { name: '上移 Pump 1' }))
    expect(props.onMoveComponent).toHaveBeenCalledWith('view-1', 'component-1', -1)
    fireEvent.click(screen.getByRole('button', { name: '下移 Pump 1' }))
    expect(props.onMoveComponent).toHaveBeenCalledWith('view-1', 'component-1', 1)
    fireEvent.click(screen.getByRole('button', { name: '刪除 Pump 1' }))
    expect(props.onRemoveComponent).toHaveBeenCalledWith('view-1', 'component-1')
  })

  it('disables reorder buttons when movement is unavailable', () => {
    renderRow({ canMoveUp: true, canMoveDown: true })

    expect((screen.getByRole('button', { name: '上移 Pump 1' }) as HTMLButtonElement).disabled)
      .toBe(true)
    expect((screen.getByRole('button', { name: '下移 Pump 1' }) as HTMLButtonElement).disabled)
      .toBe(true)
  })

  it('toggles the inverted state of an icon pair', () => {
    const props = renderRow({
      component: makeComponent({
        template: 'icon-pair',
        normalIconId: 'pair-normal',
        alarmIconId: 'pair-alarm',
      }),
    })

    const checkbox = screen.getByRole('checkbox', { name: /反轉狀態/ })
    fireEvent.click(checkbox)
    expect(props.onUpdateComponent).toHaveBeenCalledWith(
      'view-1',
      'component-1',
      { invertIconState: true },
    )
    expect(screen.queryByLabelText('顏色狀態')).toBeNull()
  })

  it('renders multi-state bindings and reports a missing icon set', () => {
    renderRow({
      component: makeComponent({
        template: 'icon-multi',
        multiIconSetId: 'missing-set',
        multiStateBindings: [
          { stateKey: 'normal', iconId: 'state-normal', tagId: 't1', shapeId: 'shape-1' },
          { stateKey: 'alarm', iconId: 'state-alarm', tagId: '', shapeId: 'shape-2' },
        ],
      }),
    })

    expect(screen.getByText('多狀態 Tag 綁定')).toBeTruthy()
    expect(screen.getByText('找不到多狀態圖示組「missing-set」。')).toBeTruthy()
    expect(screen.getByText('優先 1 · normal')).toBeTruthy()
    expect(screen.getByText('優先 2 · alarm')).toBeTruthy()
    expect(screen.queryByLabelText('顏色狀態')).toBeNull()
  })

  it('renders multi-state state names and icons when the icon set exists', () => {
    renderRow({
      component: makeComponent({
        template: 'icon-multi',
        multiIconSetId: 'multi1',
        multiStateBindings: [
          { stateKey: 'normal', iconId: 'state-normal', tagId: 't1', shapeId: 'shape-1' },
          { stateKey: 'alarm', iconId: 'state-alarm', tagId: '', shapeId: 'shape-2' },
        ],
      }),
    })

    expect(screen.getByText('優先 1 · 正常')).toBeTruthy()
    expect(screen.getByText('優先 2 · 告警')).toBeTruthy()
    expect(screen.getByAltText('正常 圖示')).toBeTruthy()
    expect(screen.getByAltText('告警 圖示')).toBeTruthy()
    expect(screen.getByLabelText('正常 狀態 Tag')).toBeTruthy()
    expect(screen.getByLabelText('告警 狀態 Tag')).toBeTruthy()
  })
})
