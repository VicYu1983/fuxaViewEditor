// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { Modal } from 'antd'
import type { MessageInstance } from 'antd/es/message/interface'
import { Children, isValidElement, type ReactElement, type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useIconLibraryManager } from '../../../src/app/hooks/useIconLibraryManager'
import { createEmptyFuxaConfig } from '../../../src/domain/config/createEmptyFuxaConfig'
import { parseFuxaConfig } from '../../../src/domain/config/parseFuxaConfig'
import { getIconLibrary } from '../../../src/domain/icons/iconLibrary'
import { addIconLibraryEntry } from '../../../src/features/icons/iconLibraryManagement'
import type { IconLibraryDialogProps, IconAddDraft } from '../../../src/ui/icons/IconLibraryDialog'

const PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z4S8AAAAASUVORK5CYII='

function pngFile(name = 'icon.png'): File {
  const bytes = Uint8Array.from(Buffer.from(PNG_BASE64, 'base64'))
  return new File([bytes], name, { type: 'image/png' })
}

function dialogChildren(element: ReactElement): ReactElement[] {
  return Children.toArray((element.props as { children?: ReactNode }).children)
    .filter((child): child is ReactElement => isValidElement(child))
}

function makeOptions(
  raw: ReturnType<typeof createEmptyFuxaConfig> = createEmptyFuxaConfig(),
) {
  const config = parseFuxaConfig(JSON.stringify(raw))
  const iconLibrary = getIconLibrary(raw)
  const messageApi = {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn(),
  } as unknown as MessageInstance
  const commitDocumentEdit = vi.fn()
  return {
    config,
    iconLibrary,
    messageApi,
    commitDocumentEdit,
    options: {
      config,
      models: new Map(),
      modifiedViewIds: new Set<string>(),
      tags: [],
      iconLibrary,
      viewNameById: new Map(),
      messageApi,
      commitDocumentEdit,
    },
  }
}

describe('useIconLibraryManager', () => {
  it('opens and closes the icon library dialog', () => {
    const { options } = makeOptions()
    const { result } = renderHook(() => useIconLibraryManager(options))

    let [libraryDialog] = dialogChildren(result.current.iconLibraryDialogs)
    expect((libraryDialog!.props as IconLibraryDialogProps).open).toBe(false)
    act(() => result.current.openIconLibrary())
    ;[libraryDialog] = dialogChildren(result.current.iconLibraryDialogs)
    expect((libraryDialog!.props as IconLibraryDialogProps).open).toBe(true)
    act(() => (libraryDialog!.props as IconLibraryDialogProps).onClose())
    ;[libraryDialog] = dialogChildren(result.current.iconLibraryDialogs)
    expect((libraryDialog!.props as IconLibraryDialogProps).open).toBe(false)
  })

  it('adds a single icon and commits the updated config', async () => {
    const { options, messageApi, commitDocumentEdit } = makeOptions()
    const { result } = renderHook(() => useIconLibraryManager(options))
    const [libraryDialog] = dialogChildren(result.current.iconLibraryDialogs)
    const draft: IconAddDraft = {
      name: 'pump',
      type: 'single',
      singleFile: pngFile(),
      normalFile: null,
      alarmFile: null,
      multiStateDrafts: [{ name: '', file: null }],
    }

    let saved: boolean | undefined
    await act(async () => {
      saved = await (libraryDialog!.props as IconLibraryDialogProps).onAddIcon(draft)
    })

    expect(saved).toBe(true)
    expect(commitDocumentEdit).toHaveBeenCalledOnce()
    const [base, nextConfig] = commitDocumentEdit.mock.calls[0]!
    expect(base).toBe(options.config)
    expect(getIconLibrary(nextConfig)).toMatchObject([{ name: 'pump' }])
    expect(messageApi.success).toHaveBeenCalledWith('已新增圖示。')
  })

  it('reports invalid add requests and refuses without config', async () => {
    const { options, messageApi, commitDocumentEdit } = makeOptions()
    const { result } = renderHook(() => useIconLibraryManager(options))
    const [libraryDialog] = dialogChildren(result.current.iconLibraryDialogs)
    const draft: IconAddDraft = {
      name: 'pump',
      type: 'single',
      singleFile: null,
      normalFile: null,
      alarmFile: null,
      multiStateDrafts: [{ name: '', file: null }],
    }

    let saved: boolean | undefined
    await act(async () => {
      saved = await (libraryDialog!.props as IconLibraryDialogProps).onAddIcon(draft)
    })
    expect(saved).toBe(false)
    expect(messageApi.error).toHaveBeenCalledWith('新增圖示失敗：請選擇一張圖片。')
    expect(commitDocumentEdit).not.toHaveBeenCalled()

    const noConfig = makeOptions()
    const { result: noConfigResult } = renderHook(() => useIconLibraryManager({
      ...noConfig.options,
      config: null,
    }))
    const [noConfigDialog] = dialogChildren(noConfigResult.current.iconLibraryDialogs)
    expect((noConfigDialog!.props as IconLibraryDialogProps).canEdit).toBe(false)
    await expect(
      (noConfigDialog!.props as IconLibraryDialogProps).onAddIcon(draft),
    ).resolves.toBe(false)
  })

  it('confirms removal of an unused icon', () => {
    const raw = addIconLibraryEntry(
      createEmptyFuxaConfig(),
      'pump',
      'single',
      [Uint8Array.from(Buffer.from(PNG_BASE64, 'base64'))],
      window.crypto,
    )
    const { options, messageApi, commitDocumentEdit } = makeOptions(raw)
    const iconId = getIconLibrary(raw)[0]!.id
    let confirmConfig: { onOk?: () => void } | undefined
    const confirmSpy = vi.spyOn(Modal, 'confirm').mockImplementation((config) => {
      confirmConfig = config as unknown as { onOk?: () => void }
      return {} as never
    })
    const { result } = renderHook(() => useIconLibraryManager(options))
    const [libraryDialog] = dialogChildren(result.current.iconLibraryDialogs)

    act(() => (libraryDialog!.props as IconLibraryDialogProps).onRemoveIcon(iconId))
    expect(confirmConfig).toBeDefined()
    act(() => confirmConfig?.onOk?.())
    expect(commitDocumentEdit).toHaveBeenCalledOnce()
    expect(getIconLibrary(commitDocumentEdit.mock.calls[0]![1])).toEqual([])
    expect(messageApi.success).toHaveBeenCalledWith('已刪除圖示。')
    confirmSpy.mockRestore()
  })
})
