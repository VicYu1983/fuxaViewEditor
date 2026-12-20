// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { makeMultiStateIcon, makePairIcon, makeSingleIcon } from '../../helpers/uiFixtures'
import { IconLibraryList } from '../../../src/ui/icons/IconLibraryList'

describe('IconLibraryList', () => {
  it('shows an empty state when no icons exist', () => {
    render(<IconLibraryList iconLibrary={[]} onRemoveIcon={vi.fn()} onEditMultiStateIcon={vi.fn()} />)

    expect(screen.getByText('圖示庫目前沒有項目。')).toBeTruthy()
  })

  it('renders single, pair and multi-state cards with labels and actions', () => {
    const onRemoveIcon = vi.fn()
    const onEditMultiStateIcon = vi.fn()
    render(
      <IconLibraryList
        iconLibrary={[
          makeSingleIcon('single-1', 'pump'),
          makePairIcon('pair-1', 'valve'),
          makeMultiStateIcon('multi-1', 'fan'),
        ]}
        onRemoveIcon={onRemoveIcon}
        onEditMultiStateIcon={onEditMultiStateIcon}
      />,
    )

    expect(screen.getByText('pump')).toBeTruthy()
    expect(screen.getByText('valve')).toBeTruthy()
    expect(screen.getByText('fan')).toBeTruthy()
    expect(screen.getByText('預覽')).toBeTruthy()
    expect(screen.getByText('正常')).toBeTruthy()
    expect(screen.getByText('告警')).toBeTruthy()
    expect(screen.getByText('預設／正常')).toBeTruthy()
    expect(screen.getByText('運轉')).toBeTruthy()
    expect(screen.getByText('停止')).toBeTruthy()

    const editButtons = screen.getAllByRole('button', { name: /修\s*改/ })
    expect(editButtons).toHaveLength(1)
    fireEvent.click(editButtons[0]!)
    expect(onEditMultiStateIcon).toHaveBeenCalledWith('multi-1')

    const removeButtons = screen.getAllByRole('button', { name: /刪\s*除/ })
    expect(removeButtons).toHaveLength(3)
    fireEvent.click(removeButtons[1]!)
    expect(onRemoveIcon).toHaveBeenCalledWith('pair-1')
  })
})
