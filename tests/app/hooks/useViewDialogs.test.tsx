// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { Modal } from 'antd'
import type { MessageInstance } from 'antd/es/message/interface'
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useViewDialogs } from '../../../src/app/hooks/useViewDialogs'
import { createEmptyFuxaConfig } from '../../../src/domain/config/createEmptyFuxaConfig'
import { parseFuxaConfig } from '../../../src/domain/config/parseFuxaConfig'
import { createEmptyViewModel } from '../../../src/features/views/createViewModel'
import { ViewNameDialog } from '../../../src/ui/view/ViewNameDialog'
import { ViewSettingsDialog } from '../../../src/ui/view/ViewSettingsDialog'

interface ViewNameProps {
  mode: 'create' | 'rename' | null
  initialName: string
  validateName: (value: unknown) => void
  onSubmit: (values: { name: string }) => void
  onCancel: () => void
}

interface ViewSettingsProps {
  open: boolean
  tab: string
  onCancel: () => void
}

function dialogChildren(element: ReactElement): ReactElement[] {
  return Children.toArray((element.props as { children?: ReactNode }).children)
    .filter((child): child is ReactElement => isValidElement(child))
}

function childProps<T>(element: ReactElement, type: unknown): T {
  const child = dialogChildren(element).find((candidate) => candidate.type === type)
  if (!child) throw new Error('Missing dialog child')
  return child.props as T
}

function makeSetup(twoViews = false) {
  const raw = createEmptyFuxaConfig()
  if (twoViews) {
    raw.hmi.views.push({
      id: 'view-2',
      name: 'Second',
      profile: { width: 800, height: 600 },
      items: {},
      svgcontent: '<svg width="800" height="600" xmlns="http://www.w3.org/2000/svg"><g><title>Layer 1</title></g></svg>',
    })
  }
  const config = parseFuxaConfig(JSON.stringify(raw))
  const firstId = config.views[0]!.id
  const models = new Map(config.views.map((view) => [
    view.id,
    createEmptyViewModel(config.rawConfig, view.id),
  ]))
  const messageApi = {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  } as unknown as MessageInstance
  const commitDocumentEdit = vi.fn()
  const setSelectedViewId = vi.fn()
  return {
    config,
    firstId,
    models,
    messageApi,
    commitDocumentEdit,
    setSelectedViewId,
    options: {
      config,
      models,
      modifiedViewIds: new Set<string>(),
      tags: [],
      iconLibrary: [],
      selectedView: config.views[0],
      selectedViewId: firstId,
      messageApi,
      commitDocumentEdit,
      setSelectedViewId,
    },
  }
}

describe('useViewDialogs', () => {
  it('validates and creates a blank view', () => {
    const { options, messageApi, commitDocumentEdit, setSelectedViewId } = makeSetup()
    const { result } = renderHook(() => useViewDialogs(options))

    let dialog = childProps<ViewNameProps>(result.current.viewDialogs, ViewNameDialog)
    expect(dialog.mode).toBeNull()

    act(() => result.current.openViewDialog('create'))
    dialog = childProps<ViewNameProps>(result.current.viewDialogs, ViewNameDialog)
    expect(dialog.mode).toBe('create')
    expect(() => dialog.validateName(' mainview ')).toThrow('此 View 名稱已存在，請使用不同名稱。')
    expect(() => dialog.validateName('New View')).not.toThrow()

    act(() => dialog.onSubmit({ name: '   ' }))
    expect(messageApi.error).toHaveBeenCalledWith('View 名稱不可空白。')
    expect(commitDocumentEdit).not.toHaveBeenCalled()

    act(() => dialog.onSubmit({ name: 'New View' }))
    expect(commitDocumentEdit).toHaveBeenCalledOnce()
    const [, nextRaw, nextModels] = commitDocumentEdit.mock.calls[0]!
    expect(nextRaw.hmi.views).toHaveLength(2)
    expect(nextRaw.hmi.views[1]).toMatchObject({ name: 'New View' })
    const createdId = nextRaw.hmi.views[1].id
    expect(typeof createdId).toBe('string')
    expect(nextModels.has(createdId)).toBe(true)
    expect(setSelectedViewId).toHaveBeenCalledWith(createdId)
    expect(messageApi.success).toHaveBeenCalledWith('已新增空白 View「New View」。')
    dialog = childProps<ViewNameProps>(result.current.viewDialogs, ViewNameDialog)
    expect(dialog.mode).toBeNull()
  })

  it('renames the selected view and closes without changes for the same name', () => {
    const { options, messageApi, commitDocumentEdit } = makeSetup()
    const { result } = renderHook(() => useViewDialogs(options))

    act(() => result.current.openViewDialog('rename'))
    let dialog = childProps<ViewNameProps>(result.current.viewDialogs, ViewNameDialog)
    expect(dialog.mode).toBe('rename')
    expect(dialog.initialName).toBe('MainView')

    act(() => dialog.onSubmit({ name: 'MainView' }))
    expect(commitDocumentEdit).not.toHaveBeenCalled()
    expect(messageApi.success).not.toHaveBeenCalled()
    dialog = childProps<ViewNameProps>(result.current.viewDialogs, ViewNameDialog)
    expect(dialog.mode).toBeNull()

    act(() => result.current.openViewDialog('rename'))
    dialog = childProps<ViewNameProps>(result.current.viewDialogs, ViewNameDialog)
    act(() => dialog.onSubmit({ name: 'Renamed' }))
    expect(commitDocumentEdit).toHaveBeenCalledOnce()
    const [, nextRaw] = commitDocumentEdit.mock.calls[0]!
    expect(nextRaw.hmi.views[0]).toMatchObject({ name: 'Renamed' })
    expect(messageApi.success).toHaveBeenCalledWith('已將 View 名稱修改為「Renamed」。')
  })

  it('confirms deletion of the selected view and switches to the fallback view', () => {
    const { options, firstId, messageApi, commitDocumentEdit, setSelectedViewId } = makeSetup(true)
    let confirmConfig: { onOk?: () => void } | undefined
    const confirmSpy = vi.spyOn(Modal, 'confirm').mockImplementation((config) => {
      confirmConfig = config as unknown as { onOk?: () => void }
      return {} as never
    })
    const { result } = renderHook(() => useViewDialogs(options))

    act(() => result.current.handleDeleteSelectedView())
    expect(confirmConfig).toBeDefined()
    act(() => confirmConfig?.onOk?.())
    expect(commitDocumentEdit).toHaveBeenCalledOnce()
    const [, nextRaw, nextModels, nextModified] = commitDocumentEdit.mock.calls[0]!
    expect(nextRaw.hmi.views).toHaveLength(1)
    expect(nextModels.has(firstId)).toBe(false)
    expect(nextModified.has(firstId)).toBe(false)
    expect(setSelectedViewId).toHaveBeenCalledWith('view-2')
    expect(messageApi.success).toHaveBeenCalledWith('已刪除 View，並處理其起始頁／導覽引用。')
    confirmSpy.mockRestore()
  })

  it('does nothing when trying to delete the only view', () => {
    const { options, messageApi, commitDocumentEdit } = makeSetup()
    const { result } = renderHook(() => useViewDialogs(options))

    act(() => result.current.handleDeleteSelectedView())
    expect(commitDocumentEdit).not.toHaveBeenCalled()
    expect(messageApi.error).not.toHaveBeenCalled()
  })

  it('opens and cancels the floor frame and view settings dialog', () => {
    const { options } = makeSetup()
    const { result } = renderHook(() => useViewDialogs(options))

    act(() => result.current.openFloorFrameDialog())
    let settings = childProps<ViewSettingsProps>(result.current.viewDialogs, ViewSettingsDialog)
    expect(settings.open).toBe(true)
    expect(settings.tab).toBe('floor-frame')
    act(() => settings.onCancel())
    settings = childProps<ViewSettingsProps>(result.current.viewDialogs, ViewSettingsDialog)
    expect(settings.open).toBe(false)
  })
})
