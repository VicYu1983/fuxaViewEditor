// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ViewSettingsDialog,
  type FloorGroupFrameFormValues,
  type ViewPropertiesFormValues,
} from '../../../src/ui/view/ViewSettingsDialog'

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', ResizeObserverStub)
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }),
})

const floorFrameValues: FloorGroupFrameFormValues = {
  fill: '#112233',
  fillOpacityPercent: 40,
  stroke: '#445566',
  strokeWidth: 2,
  cornerRadius: 8,
  padding: 12,
}

const viewPropertiesValues: ViewPropertiesFormValues = {
  viewWidth: 1280,
  viewHeight: 720,
  bkcolor: '#000000',
  viewTitleColor: '#ffffff',
  viewTitleFontSize: 20,
  siteName: '測試案場',
  siteColor: '#eeeeee',
  siteFontSize: 16,
  siteBold: true,
  siteItalic: false,
  siteUnderline: true,
}

describe('ViewSettingsDialog', () => {
  afterEach(() => {
    cleanup()
  })

  it('fills the floor frame form with initial values and submits them', async () => {
    const onFloorFrameSubmit = vi.fn()
    render(
      <ViewSettingsDialog
        open
        tab="floor-frame"
        onTabChange={vi.fn()}
        floorFrameInitialValues={floorFrameValues}
        viewPropertiesInitialValues={viewPropertiesValues}
        onFloorFrameSubmit={onFloorFrameSubmit}
        onViewPropertiesSubmit={vi.fn()}
        onCancel={vi.fn()}
      />,
    )
    expect((screen.getByLabelText('透明度 (%)') as HTMLInputElement).value).toBe('40')
    expect((screen.getByLabelText('群組底框底色') as HTMLInputElement).value).toBe('#112233')
    fireEvent.click(screen.getByRole('button', { name: /套用所有 View/ }))
    await waitFor(() => {
      expect(onFloorFrameSubmit).toHaveBeenCalledWith(floorFrameValues)
    })
  })

  it('fills the view properties form with initial values and submits them', async () => {
    const onViewPropertiesSubmit = vi.fn()
    render(
      <ViewSettingsDialog
        open
        tab="view-properties"
        onTabChange={vi.fn()}
        floorFrameInitialValues={floorFrameValues}
        viewPropertiesInitialValues={viewPropertiesValues}
        onFloorFrameSubmit={vi.fn()}
        onViewPropertiesSubmit={onViewPropertiesSubmit}
        onCancel={vi.fn()}
      />,
    )
    expect((screen.getByLabelText('案場名稱') as HTMLInputElement).value).toBe('測試案場')
    expect((screen.getByLabelText('View 寬度') as HTMLInputElement).value).toBe('1280')
    fireEvent.click(screen.getByRole('button', { name: /套用所有 View/ }))
    await waitFor(() => {
      expect(onViewPropertiesSubmit).toHaveBeenCalledWith(viewPropertiesValues)
    })
  })
})
