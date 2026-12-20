import { Button, Card, Empty, Image, Space, Typography } from 'antd'
import { getIconAssets, type IconLibraryEntry } from '../../domain/icons/iconLibrary'

const { Text } = Typography

export interface IconLibraryListProps {
  iconLibrary: IconLibraryEntry[]
  onRemoveIcon: (iconId: string) => void
  onEditMultiStateIcon: (iconId: string) => void
}

export function IconLibraryList({
  iconLibrary,
  onRemoveIcon,
  onEditMultiStateIcon,
}: IconLibraryListProps) {
  if (!iconLibrary.length) {
    return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="圖示庫目前沒有項目。" />
  }

  return (
    <div className="icon-library-list">
      {iconLibrary.map((icon) => {
        const assets = getIconAssets(icon)
        return (
          <Card
            key={icon.id}
            size="small"
            title={icon.name}
            extra={(
              <Space size="small">
                {icon.type === 'multi-state' && (
                  <Button
                    size="small"
                    onClick={() => onEditMultiStateIcon(icon.id)}
                  >
                    修改
                  </Button>
                )}
                <Button danger size="small" onClick={() => onRemoveIcon(icon.id)}>刪除</Button>
              </Space>
            )}
          >
            <Space wrap>
              {assets.map((asset, index) => (
                <Space key={asset.id} orientation="vertical" align="center" size="small">
                  <Image src={asset.dataUrl} alt={`${icon.name} ${index + 1}`} width={64} height={64} />
                  <Text type="secondary">
                    {icon.type === 'pair'
                      ? (index === 0 ? '正常' : '告警')
                      : icon.type === 'multi-state'
                        ? index === 0 ? '預設／正常' : icon.states[index - 1]?.name
                        : '預覽'}
                  </Text>
                </Space>
              ))}
            </Space>
          </Card>
        )
      })}
    </div>
  )
}
