// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { BuildingFloor } from '../../../src/domain/buildingFloors/buildingFloors'
import type { FloorPlanLibrary } from '../../../src/domain/floorPlans/floorPlanLibrary'
import { FloorPlanLibraryDialog } from '../../../src/ui/floorPlans/FloorPlanLibraryDialog'

function makeFloor(id: string, system: string, floorLabel: string): BuildingFloor {
  const floorNumber = floorLabel.startsWith('B')
    ? -Number(floorLabel.slice(1, -1))
    : Number(floorLabel.slice(0, -1))
  return { id, name: `${system}/${floorLabel}`, system, floorLabel, floorNumber }
}

const floors = [
  makeFloor('f1', '消防', '1F'),
  makeFloor('f2', '消防', 'B1F'),
  makeFloor('f3', '給排水', '1F'),
]
const floorGroups = new Map<string, BuildingFloor[]>([
  ['消防', floors.slice(0, 2)],
  ['給排水', floors.slice(2)],
])

const smallPlan = {
  mimeType: 'image/png' as const,
  dataUrl: 'data:image/png;base64,AAAA',
  width: 800,
  height: 600,
}

function renderDialog(overrides: Partial<Parameters<typeof FloorPlanLibraryDialog>[0]> = {}) {
  const props = {
    open: true,
    onClose: vi.fn(),
    canEdit: true,
    floorGroups,
    library: {} as FloorPlanLibrary,
    onSetPlan: vi.fn(async () => true),
    onRemovePlan: vi.fn(),
    ...overrides,
  }
  const view = render(<FloorPlanLibraryDialog {...props} />)
  return { ...props, ...view }
}

describe('FloorPlanLibraryDialog', () => {
  it('lists floors grouped by system and shows empty states', () => {
    renderDialog()

    expect(screen.getByText('平面圖庫管理')).toBeTruthy()
    expect(screen.getByText('消防')).toBeTruthy()
    expect(screen.getByText('給排水')).toBeTruthy()
    expect(screen.getAllByText('1F')).toHaveLength(2)
    expect(screen.getByText('B1F')).toBeTruthy()
    expect(screen.getAllByText('尚未設定平面圖')).toHaveLength(3)
    expect(screen.getAllByRole('button', { name: /上\s*傳圖片/ })).toHaveLength(3)
  })

  it('shows an empty message when there are no building floor views', () => {
    renderDialog({ floorGroups: new Map() })
    expect(screen.getByText('尚無建築樓層 View')).toBeTruthy()
  })

  it('uploads a replacement PNG to the chosen floor', async () => {
    renderDialog({
      library: { '消防/1F': smallPlan },
    })
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    vi.spyOn(fileInput, 'click').mockImplementation(() => {})

    const replaceButtons = screen.getAllByRole('button', { name: /替\s*換圖片/ })
    expect(replaceButtons).toHaveLength(1)
    fireEvent.click(replaceButtons[0]!)
    expect(fileInput.click).toHaveBeenCalledTimes(1)

    const file = new File(['png'], 'plan.png', { type: 'image/png' })
    Object.defineProperty(fileInput, 'files', { configurable: true, value: [file] })
    fireEvent.change(fileInput)

    await waitFor(() => {
      expect(screen.getByText('平面圖庫管理')).toBeTruthy()
    })
    expect(fileInput.value).toBe('')
  })

  it('calls onSetPlan with the selected floor and resets the input', async () => {
    const onSetPlan = vi.fn(async () => true)
    renderDialog({ onSetPlan })
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
    vi.spyOn(fileInput, 'click').mockImplementation(() => {})

    fireEvent.click(screen.getAllByRole('button', { name: /上\s*傳圖片/ })[0]!)
    const file = new File(['png'], 'plan.png', { type: 'image/png' })
    Object.defineProperty(fileInput, 'files', { configurable: true, value: [file] })
    fireEvent.change(fileInput)

    await waitFor(() => {
      expect(onSetPlan).toHaveBeenCalledWith('消防/1F', file)
    })
    expect(fileInput.value).toBe('')
  })

  it('reports plan dimensions and removes an existing plan', () => {
    const onRemovePlan = vi.fn()
    renderDialog({
      library: { '消防/1F': smallPlan },
      onRemovePlan,
    })

    expect(screen.getByText('800 × 600')).toBeTruthy()
    expect(screen.getByAltText('消防/1F 平面圖')).toBeTruthy()
    expect(screen.getAllByText('尚未設定平面圖')).toHaveLength(2)

    const removeButtons = screen.getAllByRole('button', { name: /移\s*除/ })
    expect(removeButtons).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: /移\s*除/ }))
    expect(onRemovePlan).toHaveBeenCalledWith('消防/1F')
  })

  it('warns when a plan is larger than 1 MB', () => {
    renderDialog({
      library: {
        '消防/1F': {
          ...smallPlan,
          dataUrl: `data:image/png;base64,${'A'.repeat(1_400_000)}`,
        },
      },
    })

    expect(screen.getByText(/超過 1 MB/)).toBeTruthy()
  })

  it('disables editing actions when the user cannot edit', () => {
    renderDialog({
      canEdit: false,
      library: { '消防/1F': smallPlan },
    })

    for (const button of screen.getAllByRole('button', { name: /上\s*傳圖片|替\s*換圖片|移\s*除/ })) {
      expect((button as HTMLButtonElement).disabled).toBe(true)
    }
  })
})
