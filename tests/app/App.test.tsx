// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '../../src/App'

describe('App', () => {
  it('renders the welcome workspace before a project is loaded', () => {
    render(<App />)

    expect(screen.getByText('開始編輯 FUXA View')).toBeTruthy()
    expect(
      screen.getByText('請從 FUXA 編輯器開啟本工具，以載入目前專案並進行同步。'),
    ).toBeTruthy()
  })
})
