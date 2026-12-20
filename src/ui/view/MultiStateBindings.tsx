import { Alert, Image, Select, Typography } from 'antd'
import type { IconLibraryEntry } from '../../domain/icons/iconLibrary'
import { buildMultiStateTagOptions } from '../../domain/tags/componentTagOptions'
import type { IndexedTag } from '../../domain/tags/index'
import type { GeneratedComponent } from '../../domain/svg/validateGeneratedView'

const { Text } = Typography

export interface MultiStateBindingsProps {
  viewId: string
  component: GeneratedComponent
  tags: IndexedTag[]
  iconLibrary: IconLibraryEntry[]
  onUpdateMultiStateBinding: (
    viewId: string,
    component: GeneratedComponent,
    stateKey: string,
    tagId: string,
  ) => void
}

export function MultiStateBindings({
  viewId,
  component,
  tags,
  iconLibrary,
  onUpdateMultiStateBinding,
}: MultiStateBindingsProps) {
  const iconSet = iconLibrary.find((icon) =>
    icon.type === 'multi-state' && icon.id === component.multiIconSetId)
  const bindings = component.multiStateBindings ?? []

  return (
    <div className="multi-state-bindings">
      <Text strong>多狀態 Tag 綁定</Text>
      {!iconSet && (
        <Alert
          type="error"
          showIcon
          title={`找不到多狀態圖示組「${component.multiIconSetId || ''}」。`}
        />
      )}
      {bindings.map((binding, bindingIndex) => {
        const stateDefinition = iconSet?.type === 'multi-state'
          ? iconSet.states.find((state) => state.key === binding.stateKey)
          : undefined
        const stateTagOptions = buildMultiStateTagOptions(
          tags,
          bindings,
          binding.stateKey,
        )
        return (
          <div className="multi-state-binding-row" key={binding.stateKey}>
            {stateDefinition && (
              <Image
                src={stateDefinition.asset.dataUrl}
                alt={`${stateDefinition.name} 圖示`}
                width={32}
                height={32}
              />
            )}
            <Text>
              優先 {bindingIndex + 1} · {stateDefinition?.name ?? binding.stateKey}
            </Text>
            <Select
              aria-label={`${stateDefinition?.name ?? binding.stateKey} 狀態 Tag`}
              allowClear
              showSearch
              optionFilterProp="label"
              value={binding.tagId || undefined}
              placeholder="選擇 Boolean Tag"
              options={stateTagOptions}
              onChange={(tagId: string | undefined) => (
                onUpdateMultiStateBinding(
                  viewId,
                  component,
                  binding.stateKey,
                  tagId ?? '',
                )
              )}
            />
          </div>
        )
      })}
      <Text type="secondary">
        優先順序依圖示庫狀態列表設定；同一元件不可重複綁定 Tag。
      </Text>
    </div>
  )
}
