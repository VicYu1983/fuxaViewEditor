// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_GRID } from '../../../src/domain/layout/gridSettings'
import { GridSettingsCard } from '../../../src/ui/view/GridSettingsCard'

describe('GridSettingsCard', () => {
  afterEach(() => {
    cleanup()
  })

  it('renders every grid setting with its original accessible label', () => {
    render(
      <GridSettingsCard viewId="view-a" grid={DEFAULT_GRID} onUpdateGrid={vi.fn()} />,
    )
    expect(screen.getByText('每列元件數')).toBeTruthy()
    expect(screen.getByLabelText('每列元件數')).toBeTruthy()
    expect(screen.getByLabelText('起點 X')).toBeTruthy()
    expect(screen.getByLabelText('起點 Y')).toBeTruthy()
    expect(screen.getByLabelText('水平間距')).toBeTruthy()
    expect(screen.getByLabelText('垂直間距')).toBeTruthy()
    expect(screen.getByLabelText('圖示大小')).toBeTruthy()
    expect(screen.getByLabelText('標籤位置')).toBeTruthy()
    expect(screen.getByLabelText('標籤與圖示距離')).toBeTruthy()
    expect(screen.getByLabelText('標籤字級')).toBeTruthy()
  })

  it('updates the matching grid field from a numeric control', () => {
    const onUpdateGrid = vi.fn()
    render(
      <GridSettingsCard viewId="view-a" grid={DEFAULT_GRID} onUpdateGrid={onUpdateGrid} />,
    )
    fireEvent.change(screen.getByLabelText('每列元件數'), { target: { value: '12' } })
    expect(onUpdateGrid).toHaveBeenCalledWith('view-a', { columns: 12 })
  })
})
