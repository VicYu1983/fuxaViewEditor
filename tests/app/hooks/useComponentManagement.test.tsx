// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { Modal } from 'antd'
import type { MessageInstance } from 'antd/es/message/interface'
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useComponentManagement } from '../../../src/app/hooks/useComponentManagement'
import { createEmptyFuxaConfig } from '../../../src/domain/config/createEmptyFuxaConfig'
import { parseFuxaConfig } from '../../../src/domain/config/parseFuxaConfig'
import type { ExportViewModel } from '../../../src/domain/config/prepareFuxaConfigExport'
import { createEmptyViewModel } from '../../../src/features/views/createViewModel'
import { makeGeneratedComponent, makeTag } from '../../helpers/uiFixtures'

interface MoveDialogProps {
  open: boolean
  onCancel: () => void
  onOk?: () => void
}

function dialogChildren(element: ReactElement): ReactElement[] {
  return Children.toArray((element.props as { children?: ReactNode }).children)
    .filter((child): child is ReactElement => isValidElement(child))
}

function makeSetup(components = [makeGeneratedComponent()]) {
  const raw = createEmptyFuxaConfig()
  raw.hmi.views.push({
    id: 'view-2',
    name: 'Second',
    profile: { width: 800, height: 600 },
    items: {},
    svgcontent: '<svg/>',
  })
  const config = parseFuxaConfig(JSON.stringify(raw))
  const firstId = config.views[0]!.id
  const model = {
    ...createEmptyViewModel(config.rawConfig, firstId),
    components,
  } as ExportViewModel
  const models = new Map<string, ExportViewModel>([
    [firstId, model],
    ['view-2', createEmptyViewModel(config.rawConfig, 'view-2')],
  ])
  const messageApi = {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  } as unknown as MessageInstance
  const editView = vi.fn()
  const options = {
    config,
    models,
    modifiedViewIds: new Set<string>(),
    tags: [
      makeTag({ id: 'tag-bool', name: 'Bool Tag', type: 'Bool', memaddress: '000000' }),
      makeTag({ id: 'tag-number', name: 'Number Tag', type: 'number', memaddress: '000000' }),
      makeTag({ id: 'tag-coil', name: 'Coil Tag', type: 'Bool', memaddress: '000000' }),
      makeTag({ id: 'tag-register', name: 'Register Tag', type: 'Bool', memaddress: '400000' }),
    ],
    iconLibrary: [],
    selectedView: config.views[0],
    selectedModel: model,
    viewNameById: new Map([[firstId, 'MainView'], ['view-2', 'Second']]),
    messageApi,
    replaceDocument: vi.fn(),
    editView,
    setSelectedViewId: vi.fn(),
  }
  return { options, config, models, firstId, model, messageApi, editView }
}

describe('useComponentManagement', () => {
  it('opens and cancels component and batch move dialogs', () => {
    const { options, firstId } = makeSetup()
    const { result } = renderHook(() => useComponentManagement(options))

    let [componentDialog, batchDialog] = dialogChildren(result.current.componentMoveDialogs)
    expect((componentDialog!.props as MoveDialogProps).open).toBe(false)
    expect((batchDialog!.props as MoveDialogProps).open).toBe(false)

    act(() => result.current.openComponentMoveDialog(firstId, 'c1'))
    ;[componentDialog] = dialogChildren(result.current.componentMoveDialogs)
    expect((componentDialog!.props as MoveDialogProps).open).toBe(true)
    act(() => (componentDialog!.props as MoveDialogProps).onCancel())
    ;[componentDialog] = dialogChildren(result.current.componentMoveDialogs)
    expect((componentDialog!.props as MoveDialogProps).open).toBe(false)

    act(() => result.current.openBatchMoveDialog(firstId))
    ;[, batchDialog] = dialogChildren(result.current.componentMoveDialogs)
    expect((batchDialog!.props as MoveDialogProps).open).toBe(true)
    act(() => (batchDialog!.props as MoveDialogProps).onCancel())
    ;[, batchDialog] = dialogChildren(result.current.componentMoveDialogs)
    expect((batchDialog!.props as MoveDialogProps).open).toBe(false)
  })

  it('reports when there is no other editable view to move to', () => {
    const { options, config, firstId, model, messageApi } = makeSetup()
    const singleViewConfig = {
      ...config,
      views: [config.views[0]!],
    }
    const { result } = renderHook(() => useComponentManagement({
      ...options,
      config: singleViewConfig,
      models: new Map([[firstId, model]]),
    }))

    act(() => result.current.openComponentMoveDialog(firstId, 'c1'))
    expect(messageApi.info).toHaveBeenCalledWith('沒有其他可編輯的 View 可移動元件。')
    const [componentDialog] = dialogChildren(result.current.componentMoveDialogs)
    expect((componentDialog!.props as MoveDialogProps).open).toBe(false)
  })

  it('updates grid, floor plan and floor tag offsets through editView', () => {
    const { options, firstId, model, editView } = makeSetup()
    const { result } = renderHook(() => useComponentManagement(options))

    act(() => result.current.handleUpdateGrid(firstId, { columns: 6 }))
    expect(editView).toHaveBeenLastCalledWith(firstId, {
      ...model,
      grid: { ...model.grid, columns: 6 },
    })

    act(() => result.current.handleUpdateFloorPlan(firstId, true))
    expect(editView).toHaveBeenLastCalledWith(firstId, { ...model, floorPlan: true })

    act(() => result.current.handleMoveFloorTag(firstId, 'tag-1', 1.26, 2.34))
    expect(editView).toHaveBeenLastCalledWith(firstId, {
      ...model,
      floorPlanTagOffsets: { 'tag-1': { dx: 1.3, dy: 2.3 } },
    })
  })

  it('validates Switch tag bindings and allows only Boolean Coil tags', () => {
    const switchComponent = makeGeneratedComponent({
      key: 'c-switch',
      template: 'switch',
      label: 'Switch',
    })
    const { options, firstId, editView, messageApi } = makeSetup([switchComponent])
    const { result } = renderHook(() => useComponentManagement(options))

    act(() => result.current.handleUpdateComponent(firstId, 'c-switch', { tagId: 'tag-number' }))
    expect(messageApi.warning).toHaveBeenCalledWith('Switch 只能綁定 Boolean Coil Tag。')
    expect(editView).not.toHaveBeenCalled()

    act(() => result.current.handleUpdateComponent(firstId, 'c-switch', { tagId: 'tag-register' }))
    expect(editView).not.toHaveBeenCalled()

    act(() => result.current.handleUpdateComponent(firstId, 'c-switch', { tagId: 'tag-coil' }))
    expect(editView).toHaveBeenCalledOnce()
    expect(editView.mock.calls[0]?.[1].components[0]).toMatchObject({ tagId: 'tag-coil' })
  })

  it('prevents invalid or duplicate multi-state tag bindings', () => {
    const component = makeGeneratedComponent({
      key: 'c-multi',
      multiIconSetId: 'multi-1',
      multiStateBindings: [
        { stateKey: 'running', iconId: 'running', tagId: 'tag-bool', shapeId: 'SHE-1' },
        { stateKey: 'stopped', iconId: 'stopped', tagId: '', shapeId: 'SHE-2' },
      ],
    })
    const { options, firstId, editView, messageApi } = makeSetup([component])
    const { result } = renderHook(() => useComponentManagement(options))
    const model = options.models.get(firstId)!
    const target = model.components[0]!

    act(() => result.current.handleUpdateMultiStateBinding(firstId, target, 'stopped', 'tag-number'))
    expect(messageApi.warning).toHaveBeenCalledWith('多狀態規則只能綁定 Boolean Tag。')
    expect(editView).not.toHaveBeenCalled()

    act(() => result.current.handleUpdateMultiStateBinding(firstId, target, 'stopped', 'tag-bool'))
    expect(messageApi.warning).toHaveBeenLastCalledWith(
      '同一元件的多個狀態不能重複使用相同的 Tag。',
    )
    expect(editView).not.toHaveBeenCalled()

    act(() => result.current.handleUpdateMultiStateBinding(firstId, target, 'stopped', 'tag-coil'))
    expect(editView).toHaveBeenCalledOnce()
    expect(editView.mock.calls[0]?.[1].components[0].multiStateBindings).toEqual([
      { stateKey: 'running', iconId: 'running', tagId: 'tag-bool', shapeId: 'SHE-1' },
      { stateKey: 'stopped', iconId: 'stopped', tagId: 'tag-coil', shapeId: 'SHE-2' },
    ])
  })

  it('removes a managed component only after confirmation', () => {
    const { options, firstId, editView } = makeSetup()
    let confirmConfig: { onOk?: () => void } | undefined
    const confirmSpy = vi.spyOn(Modal, 'confirm').mockImplementation((config) => {
      confirmConfig = config as unknown as { onOk?: () => void }
      return {} as never
    })
    const { result } = renderHook(() => useComponentManagement(options))

    act(() => result.current.handleRemoveComponent(firstId, 'c1'))
    expect(confirmConfig).toBeDefined()
    expect(editView).not.toHaveBeenCalled()
    act(() => confirmConfig?.onOk?.())
    expect(editView).toHaveBeenCalledOnce()
    expect(editView.mock.calls[0]?.[1].components).toEqual([])

    confirmSpy.mockRestore()
  })
})
