import {
  Button,
  Checkbox,
  Input,
  Select,
  Space,
} from 'antd'
import {
  DeleteOutlined,
  DownOutlined,
  SwapOutlined,
  UpOutlined,
} from '@ant-design/icons'
import type { IconLibraryEntry } from '../../domain/icons/iconLibrary'
import { isBooleanTag, type IndexedTag } from '../../domain/tags/index'
import { buildComponentTagOptions } from '../../domain/tags/componentTagOptions'
import type { GeneratedComponent } from '../../domain/svg/validateGeneratedView'
import {
  getComponentGraphicChoices,
  selectedComponentGraphic,
} from '../../features/icons/componentGraphics'
import { MultiStateBindings } from './MultiStateBindings'

export type ComponentUpdate = Partial<Pick<
  GeneratedComponent,
  'label' | 'tagId' | 'palette' | 'invertIconState'
>>

export interface ComponentRowProps {
  viewId: string
  component: GeneratedComponent
  tags: IndexedTag[]
  iconLibrary: IconLibraryEntry[]
  canMoveUp: boolean
  canMoveDown: boolean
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

export function ComponentRow({
  viewId,
  component,
  tags,
  iconLibrary,
  canMoveUp,
  canMoveDown,
  onUpdateComponent,
  onUpdateGraphic,
  onUpdateMultiStateBinding,
  onMoveComponent,
  onOpenComponentMove,
  onRemoveComponent,
}: ComponentRowProps) {
  return (
    <div
      className={`component-row${
        component.template === 'icon-multi' ? ' component-row-multi' : ''
      }`}
    >
      <div className="component-meta">
        <Input
          aria-label="元件標籤"
          value={component.label ?? ''}
          placeholder="元件標籤"
          maxLength={120}
          onChange={(event) => onUpdateComponent(
            viewId,
            component.key,
            { label: event.target.value },
          )}
        />
        <Select
          aria-label="綁定 Tag"
          showSearch
          optionFilterProp="label"
          value={component.tagId || undefined}
          placeholder="選擇 Tag"
          options={buildComponentTagOptions(tags, component)}
          onChange={(tagId: string) => {
            if (component.template === 'icon-multi') {
              const primaryBinding = component.multiStateBindings?.[0]
              if (primaryBinding) {
                onUpdateMultiStateBinding(
                  viewId,
                  component,
                  primaryBinding.stateKey,
                  tagId,
                )
                return
              }
            }
            onUpdateComponent(viewId, component.key, { tagId })
          }}
        />
        <Select
          aria-label="圖形"
          value={selectedComponentGraphic(component, iconLibrary)}
          options={getComponentGraphicChoices(
            iconLibrary,
            component,
            isBooleanTag(tags.find((tag) => tag.id === component.tagId)),
          )}
          onChange={(value: string) => onUpdateGraphic(viewId, component, value)}
        />
        {component.template === 'icon-pair' && (
          <Checkbox
            checked={Boolean(component.invertIconState)}
            onChange={(event) => onUpdateComponent(
              viewId,
              component.key,
              { invertIconState: event.target.checked },
            )}
          >
            反轉狀態
          </Checkbox>
        )}
        {component.template !== 'icon-pair'
          && component.template !== 'icon-multi' && (
          <Select
            aria-label="顏色狀態"
            value={component.palette === 'alarm' ? 'alarm' : 'normal'}
            options={[
              { value: 'normal', label: '一般狀態配色' },
              { value: 'alarm', label: '告警狀態配色' },
            ]}
            onChange={(palette: 'normal' | 'alarm') => onUpdateComponent(
              viewId,
              component.key,
              { palette },
            )}
          />
        )}
      </div>
      {component.template === 'icon-multi' && (
        <MultiStateBindings
          viewId={viewId}
          component={component}
          tags={tags}
          iconLibrary={iconLibrary}
          onUpdateMultiStateBinding={onUpdateMultiStateBinding}
        />
      )}
      <Space
        className="component-actions"
        direction="vertical"
        size={0}
      >
        <Button
          size="small"
          type="text"
          aria-label={`移動 ${component.label || '元件'} 至其他 View`}
          title="移動至其他 View"
          onClick={() => onOpenComponentMove(viewId, component.key)}
          icon={<SwapOutlined />}
        />
        <Button
          size="small"
          type="text"
          aria-label={`上移 ${component.label || '元件'}`}
          title="在此群組上移"
          disabled={canMoveUp}
          onClick={() => onMoveComponent(viewId, component.key, -1)}
          icon={<UpOutlined />}
        />
        <Button
          size="small"
          type="text"
          aria-label={`下移 ${component.label || '元件'}`}
          title="在此群組下移"
          disabled={canMoveDown}
          onClick={() => onMoveComponent(viewId, component.key, 1)}
          icon={<DownOutlined />}
        />
        <Button
          danger
          size="small"
          type="text"
          aria-label={`刪除 ${component.label || '元件'}`}
          title="刪除此元件"
          onClick={() => {
            if (window.confirm('刪除此元件？匯出時會從 View 的 SVG 和 items 一併移除。')) {
              onRemoveComponent(viewId, component.key)
            }
          }}
          icon={<DeleteOutlined />}
        />
      </Space>
    </div>
  )
}
