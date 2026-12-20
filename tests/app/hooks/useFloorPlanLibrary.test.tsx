// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import type { MessageInstance } from 'antd/es/message/interface'
import { describe, expect, it, vi } from 'vitest'
import { useFloorPlanLibrary } from '../../../src/app/hooks/useFloorPlanLibrary'
import type { ExportViewModel } from '../../../src/domain/config/prepareFuxaConfigExport'
import { parseFuxaConfig } from '../../../src/domain/config/parseFuxaConfig'
import type { ParsedFuxaConfig } from '../../../src/domain/config/types'
import type { FloorPlanLibraryDialogProps } from '../../../src/ui/floorPlans/FloorPlanLibraryDialog'

const PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z4S8AAAAASUVORK5CYII='

function pngFile(name = 'plan.png', type = 'image/png'): File {
  const bytes = Uint8Array.from(Buffer.from(PNG_BASE64, 'base64'))
  return new File([bytes], name, { type })
}

function makeParsedConfig(): ParsedFuxaConfig {
  const parsed = parseFuxaConfig(JSON.stringify({
    devices: {},
    hmi: {
      views: [
        { id: 'v1', name: '排風系統/1F', items: {}, svgcontent: '<svg/>' },
        { id: 'v2', name: '排風系統/1F', items: {}, svgcontent: '<svg/>' },
      ],
    },
  }))
  return parsed
}

function makeModel(viewId: string, floorPlan: boolean): ExportViewModel {
  return {
    viewId,
    components: [],
    grid: {},
    floorPlan,
  } as unknown as ExportViewModel
}

function makeProps(overrides: Partial<Parameters<typeof useFloorPlanLibrary>[0]> = {}) {
  const config = makeParsedConfig()
  const models = new Map<string, ExportViewModel>([
    ['v1', makeModel('v1', true)],
    ['v2', makeModel('v2', true)],
  ])
  return {
    config,
    models,
    modifiedViewIds: new Set<string>(['v1']),
    buildingFloorGroups: new Map(),
    messageApi: {
      success: vi.fn(),
      error: vi.fn(),
    } as unknown as MessageInstance,
    commitDocumentEdit: vi.fn(),
    ...overrides,
  }
}

function dialogProps(element: ReturnType<typeof useFloorPlanLibrary>['floorPlanLibraryDialog']) {
  return element.props as FloorPlanLibraryDialogProps
}

describe('useFloorPlanLibrary', () => {
  it('opens the dialog and reads the stored plan library', () => {
    const props = makeProps()
    const { result } = renderHook(() => useFloorPlanLibrary(props))

    expect(result.current.floorPlanLibrary).toEqual({})
    expect(dialogProps(result.current.floorPlanLibraryDialog).open).toBe(false)
    act(() => result.current.openFloorPlanLibrary())
    const dialog = dialogProps(result.current.floorPlanLibraryDialog)
    expect(dialog.open).toBe(true)
    expect(dialog.canEdit).toBe(true)
    act(() => dialog.onClose())
    expect(dialogProps(result.current.floorPlanLibraryDialog).open).toBe(false)
  })

  it('saves an uploaded PNG and marks floor-plan views for re-apply', async () => {
    const props = makeProps()
    const { result } = renderHook(() => useFloorPlanLibrary(props))

    let saved: boolean | undefined
    await act(async () => {
      saved = await dialogProps(result.current.floorPlanLibraryDialog)
        .onSetPlan('排風系統/1F', pngFile())
    })

    expect(saved).toBe(true)
    expect(props.commitDocumentEdit).toHaveBeenCalledOnce()
    const [base, nextConfig, nextModels, affectedIds] = vi.mocked(props.commitDocumentEdit).mock.calls[0]!
    expect(base).toBe(props.config)
    expect(nextModels).toBeUndefined()
    expect(affectedIds).toEqual(new Set(['v1', 'v2']))
    expect(nextConfig.extra).toMatchObject({
      fuxaSetting: {
        floorPlans: {
          '排風系統/1F': { mimeType: 'image/png', width: 1, height: 1 },
        },
      },
    })
    expect((props.messageApi.success as ReturnType<typeof vi.fn>)).toHaveBeenCalledWith(
      '已更新平面圖。',
    )
  })

  it('reports upload failures and rejects non-PNG files', async () => {
    const props = makeProps()
    const { result } = renderHook(() => useFloorPlanLibrary(props))

    let saved: boolean | undefined
    await act(async () => {
      saved = await dialogProps(result.current.floorPlanLibraryDialog)
        .onSetPlan('排風系統/1F', pngFile('plan.jpg', 'image/jpeg'))
    })

    expect(saved).toBe(false)
    expect(props.commitDocumentEdit).not.toHaveBeenCalled()
    expect((props.messageApi.error as ReturnType<typeof vi.fn>)).toHaveBeenCalledWith(
      '設定平面圖失敗：平面圖只接受 PNG 圖片。',
    )
  })

  it('refuses uploads without loaded config', async () => {
    const props = makeProps({ config: null })
    const { result } = renderHook(() => useFloorPlanLibrary(props))

    expect(dialogProps(result.current.floorPlanLibraryDialog).canEdit).toBe(false)
    await expect(
      dialogProps(result.current.floorPlanLibraryDialog).onSetPlan('排風系統/1F', pngFile()),
    ).resolves.toBe(false)
    expect(props.commitDocumentEdit).not.toHaveBeenCalled()
  })

  it('removes a stored floor plan', () => {
    const props = makeProps()
    const { result, rerender } = renderHook(() => useFloorPlanLibrary(props))
    act(() => {
      dialogProps(result.current.floorPlanLibraryDialog).onRemovePlan('排風系統/1F')
    })
    expect(props.commitDocumentEdit).toHaveBeenCalledOnce()
    const nextConfig = vi.mocked(props.commitDocumentEdit).mock.calls[0]![1]
    expect(nextConfig.extra).toMatchObject({ fuxaSetting: { floorPlans: {} } })
    expect((props.messageApi.success as ReturnType<typeof vi.fn>)).toHaveBeenCalledWith(
      '已移除平面圖。',
    )
    rerender()
  })
})
