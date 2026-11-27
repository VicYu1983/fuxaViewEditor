import { useRef } from 'react'
import { RedoOutlined, UndoOutlined } from '@ant-design/icons'
import { Button, Input, Layout, Space, Tooltip, Typography } from 'antd'

const { Header } = Layout
const { Text } = Typography

export interface EditorHeaderProps {
  projectName: string
  onProjectNameChange: (value: string) => void
  canUndo: boolean
  canRedo: boolean
  onUndo: () => void
  onRedo: () => void
  fuxaSyncStatus: 'disconnected' | 'ready' | 'pending'
  hasConfig: boolean
  isDirty: boolean
  onLoadConfigFile: (file: File) => void
  onExportConfig: () => void
  onSyncToFuxa: () => void
  onOpenProjectManager: () => void
  onOpenAutoView: () => void
  onOpenIconLibrary: () => void
  onOpenFloorPlanLibrary: () => void
  onOpenViewSettings: () => void
}

export function EditorHeader({
  projectName,
  onProjectNameChange,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  fuxaSyncStatus,
  hasConfig,
  isDirty,
  onLoadConfigFile,
  onExportConfig,
  onSyncToFuxa,
  onOpenProjectManager,
  onOpenAutoView,
  onOpenIconLibrary,
  onOpenFloorPlanLibrary,
  onOpenViewSettings,
}: EditorHeaderProps) {
  const configFileInputRef = useRef<HTMLInputElement>(null)

  return (
    <Header className="editor-header">
      <div className="brand">
        <div className="brand-mark">F</div>
        <div>
          <Text className="brand-name">FUXA View Editor</Text>
          <Text className="brand-caption">View 元件批次管理工具</Text>
        </div>
      </div>
      <Space size="middle">
        <Input
          className="project-name-input"
          aria-label="專案名稱"
          placeholder="輸入專案名稱"
          maxLength={120}
          value={projectName}
          onChange={(event) => onProjectNameChange(event.target.value)}
          title="載入時使用 JSON 最外層的 name；匯出時也會同步更新該欄位。"
        />
        <Tooltip title="復原">
          <Button
            aria-label="復原"
            icon={<UndoOutlined />}
            disabled={!canUndo}
            onClick={onUndo}
          />
        </Tooltip>
        <Tooltip title="重做">
          <Button
            aria-label="重做"
            icon={<RedoOutlined />}
            disabled={!canRedo}
            onClick={onRedo}
          />
        </Tooltip>
        <Button onClick={() => configFileInputRef.current?.click()}>
          讀取 JSON
        </Button>
        <input
          ref={configFileInputRef}
          type="file"
          accept="application/json,.json"
          aria-label="讀取 JSON 檔案"
          hidden
          onChange={(event) => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (file) onLoadConfigFile(file)
          }}
        />
        <Button disabled={!hasConfig} onClick={onExportConfig}>
          {isDirty ? '匯出修改' : '另存新 JSON'}
        </Button>
        {fuxaSyncStatus !== 'disconnected' && (
          <Button
            type="primary"
            loading={fuxaSyncStatus === 'pending'}
            disabled={!hasConfig || fuxaSyncStatus !== 'ready'}
            onClick={onSyncToFuxa}
          >
            同步至 FUXA
          </Button>
        )}
        <Button disabled={!hasConfig} onClick={onOpenProjectManager}>
          專案管理
        </Button>
        <Button disabled={!hasConfig} onClick={onOpenAutoView}>
          一鍵配置
        </Button>
        <Button disabled={!hasConfig} onClick={onOpenIconLibrary}>
          圖示庫
        </Button>
        <Button disabled={!hasConfig} onClick={onOpenFloorPlanLibrary}>
          平面圖庫
        </Button>
        <Button disabled={!hasConfig} onClick={onOpenViewSettings}>
          View 設定
        </Button>
      </Space>
    </Header>
  )
}
