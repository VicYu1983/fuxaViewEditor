// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import {
  EditorContext,
  useEditorContext,
  type EditorContextValue,
  type EditorState,
} from '../../../src/app/store/editorContext'

describe('editorContext', () => {
  it('throws outside EditorProvider', () => {
    expect(() => renderHook(() => useEditorContext()))
      .toThrow('useEditorContext must be used inside EditorProvider')
  })

  it('returns the provided editor context', () => {
    const value = {
      editor: { models: new Map() } as unknown as EditorState,
      dispatch: vi.fn(),
    } satisfies EditorContextValue
    const wrapper = ({ children }: { children: ReactNode }) => (
      <EditorContext.Provider value={value}>{children}</EditorContext.Provider>
    )

    const { result } = renderHook(() => useEditorContext(), { wrapper })
    expect(result.current).toBe(value)
  })
})
