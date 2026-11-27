// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EditorHeader } from '../../../src/ui/layout/EditorHeader'

function renderHeader(overrides: Partial<Parameters<typeof EditorHeader>[0]> = {}) {
  const onLoadConfigFile = vi.fn()
  render(
    <EditorHeader
      projectName="新專案"
      onProjectNameChange={() => {}}
      canUndo={false}
      canRedo={false}
      onUndo={() => {}}
      onRedo={() => {}}
      fuxaSyncStatus="disconnected"
      hasConfig={false}
      isDirty={false}
      onLoadConfigFile={onLoadConfigFile}
      onExportConfig={() => {}}
      onSyncToFuxa={() => {}}
      onOpenProjectManager={() => {}}
      onOpenAutoView={() => {}}
      onOpenIconLibrary={() => {}}
      onOpenFloorPlanLibrary={() => {}}
      onOpenViewSettings={() => {}}
      {...overrides}
    />,
  )
  return { onLoadConfigFile }
}

describe('EditorHeader', () => {
  afterEach(() => {
    cleanup()
  })

  it('offers loading a JSON file next to the save button', () => {
    const { onLoadConfigFile } = renderHeader()

    expect(screen.getByRole('button', { name: '讀取 JSON' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '另存新 JSON' })).toBeTruthy()

    const file = new File(['{}'], 'demo.json', { type: 'application/json' })
    fireEvent.change(screen.getByLabelText('讀取 JSON 檔案'), {
      target: { files: [file] },
    })

    expect(onLoadConfigFile).toHaveBeenCalledWith(file)
  })
})
