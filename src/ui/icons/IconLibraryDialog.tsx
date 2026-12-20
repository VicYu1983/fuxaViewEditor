import { useRef, type ChangeEvent } from 'react'
import { Button, Modal, Space, Typography } from 'antd'
import type { IconLibraryEntry } from '../../domain/icons/iconLibrary'
import { IconAddForm, type IconAddDraft } from './IconAddForm'
import { IconLibraryList } from './IconLibraryList'

const { Text } = Typography

export type {
  IconAddDraft,
  IconLibraryType,
  MultiStateIconDraft,
} from './IconAddForm'

export interface IconLibraryDialogProps {
  open: boolean
  onClose: () => void
  canEdit: boolean
  iconLibrary: IconLibraryEntry[]
  onExport: () => void
  onImport: (event: ChangeEvent<HTMLInputElement>) => void | Promise<void>
  /** Resolves true when the icon was added; the form is cleared only on success. */
  onAddIcon: (draft: IconAddDraft) => Promise<boolean>
  onRemoveIcon: (iconId: string) => void
  onEditMultiStateIcon: (iconId: string) => void
}

export function IconLibraryDialog({
  open,
  onClose,
  canEdit,
  iconLibrary,
  onExport,
  onImport,
  onAddIcon,
  onRemoveIcon,
  onEditMultiStateIcon,
}: IconLibraryDialogProps) {
  const importRef = useRef<HTMLInputElement>(null)

  async function handleImportChange(event: ChangeEvent<HTMLInputElement>) {
    try {
      await onImport(event)
    } catch {
      // Import failures are reported by the parent through onImport.
    }
  }

  return (
    <Modal
      open={open}
      title="圖示庫管理"
      footer={null}
      onCancel={onClose}
      width={760}
      destroyOnHidden
    >
      <Space orientation="vertical" size="middle" className="icon-library-manager">
        <Space wrap>
          <Button
            disabled={!canEdit || !iconLibrary.length}
            onClick={onExport}
          >
            匯出圖示庫
          </Button>
          <Button
            disabled={!canEdit}
            onClick={() => importRef.current?.click()}
          >
            匯入圖示庫
          </Button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            aria-label="匯入圖示庫 JSON"
            hidden
            onChange={(event) => void handleImportChange(event)}
          />
          <Text type="secondary">匯入會合併圖示；若名稱或 ID 衝突，整批匯入將被拒絕。</Text>
        </Space>
        <IconAddForm canEdit={canEdit} onAddIcon={onAddIcon} />
        <IconLibraryList
          iconLibrary={iconLibrary}
          onRemoveIcon={onRemoveIcon}
          onEditMultiStateIcon={onEditMultiStateIcon}
        />
      </Space>
    </Modal>
  )
}
