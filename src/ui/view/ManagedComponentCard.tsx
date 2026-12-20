// Here, floor means a Tag group within one View, not a cross-View building floor.
import { Button, Card, Empty, Space, Tag, Typography } from 'antd'
import type { IconLibraryEntry } from '../../domain/icons/iconLibrary'
import type { IndexedTag } from '../../domain/tags/index'
import type { GeneratedComponent } from '../../domain/svg/validateGeneratedView'
import { ComponentRow, type ComponentUpdate } from './ComponentRow'

const { Text } = Typography

export type { ComponentUpdate } from './ComponentRow'

export type ManagedComponentGroup = {
  floor: string
  title: string
  items: GeneratedComponent[]
}

type ManagedComponentCardProps = {
  viewId: string
  managedCount: number
  groups: ManagedComponentGroup[]
  tags: IndexedTag[]
  iconLibrary: IconLibraryEntry[]
  batchAddDisabled: boolean
  batchMoveDisabled: boolean
  onOpenBatchAdd: () => void
  onOpenBatchMove: (viewId: string) => void
  onUpdateComponent: (viewId: string, key: string, update: ComponentUpdate) => void
  onUpdateGraphic: (viewId: string, component: GeneratedComponent, value: string) => void
  onUpdateMultiStateBinding: (
    viewId: string,
    component: GeneratedComponent,
    stateKey: string,
    tagId: string,
  ) => void
  onMoveComponent: (viewId: string, key: string, direction: -1 | 1) => void
  onOpenComponentMove: (viewId: string, key: string) => void
  onRemoveComponent: (viewId: string, key: string) => void
}

export function ManagedComponentCard({
  viewId,
  managedCount,
  groups,
  tags,
  iconLibrary,
  batchAddDisabled,
  batchMoveDisabled,
  onOpenBatchAdd,
  onOpenBatchMove,
  onUpdateComponent,
  onUpdateGraphic,
  onUpdateMultiStateBinding,
  onMoveComponent,
  onOpenComponentMove,
  onRemoveComponent,
}: ManagedComponentCardProps) {
  return (
    <Card
      title="已管理元件"
      extra={(
        <Space>
          <Tag>{managedCount}</Tag>
          <Button
            size="small"
            disabled={batchAddDisabled}
            onClick={onOpenBatchAdd}
          >
            批次加入 Tag
          </Button>
          <Button
            size="small"
            disabled={batchMoveDisabled}
            onClick={() => onOpenBatchMove(viewId)}
          >
            批次移動
          </Button>
        </Space>
      )}
      className="view-details"
    >
      {managedCount > 0 ? (
        <div className="component-list">
          <Text type="secondary">
            使用箭頭調整同一群組內的元件順序；排序會同步套用至預覽與匯出。
          </Text>
          {groups.map((group) => (
            <section className="managed-component-floor" key={group.floor}>
              <Text className="managed-component-floor-title" type="secondary">
                {group.title}
              </Text>
              {group.items.map((component, index) => (
                <ComponentRow
                  key={component.key}
                  viewId={viewId}
                  component={component}
                  tags={tags}
                  iconLibrary={iconLibrary}
                  canMoveUp={index === 0}
                  canMoveDown={index === group.items.length - 1}
                  onUpdateComponent={onUpdateComponent}
                  onUpdateGraphic={onUpdateGraphic}
                  onUpdateMultiStateBinding={onUpdateMultiStateBinding}
                  onMoveComponent={onMoveComponent}
                  onOpenComponentMove={onOpenComponentMove}
                  onRemoveComponent={onRemoveComponent}
                />
              ))}
            </section>
          ))}
        </div>
      ) : (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="此 View 沒有可管理的元件。"
        />
      )}
    </Card>
  )
}
