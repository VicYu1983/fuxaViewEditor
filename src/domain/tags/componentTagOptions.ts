import { isBooleanTag, type IndexedTag } from './index'

export interface TagSelectOption {
  value: string
  label: string
  disabled: boolean
}

export interface MultiStateBindingRef {
  stateKey: string
  tagId: string
}

function tagLabel(tag: IndexedTag): string {
  return `${tag.deviceName} / ${tag.name} (${tag.type || '未設定型別'})`
}

export function buildComponentTagOptions(
  tags: readonly IndexedTag[],
  component: { tagId?: string; template?: string },
): TagSelectOption[] {
  const options: TagSelectOption[] = tags.map((tag) => ({
    value: tag.id,
    label: tagLabel(tag),
    disabled: (component.template === 'icon-pair' || component.template === 'icon-multi')
      && !isBooleanTag(tag),
  }))
  if (component.tagId && !tags.some((tag) => tag.id === component.tagId)) {
    options.unshift({
      value: component.tagId,
      label: `Tag 不存在（${component.tagId}）`,
      disabled: true,
    })
  }
  return options
}

export function buildMultiStateTagOptions(
  tags: readonly IndexedTag[],
  bindings: readonly MultiStateBindingRef[],
  stateKey: string,
): TagSelectOption[] {
  const options: TagSelectOption[] = tags
    .filter((tag) => isBooleanTag(tag))
    .map((tag) => ({
      value: tag.id,
      label: tagLabel(tag),
      disabled: bindings.some((candidate) => (
        candidate.stateKey !== stateKey && candidate.tagId === tag.id
      )),
    }))
  const binding = bindings.find((candidate) => candidate.stateKey === stateKey)
  if (binding?.tagId && !options.some((option) => option.value === binding.tagId)) {
    const existingTag = tags.find((tag) => tag.id === binding.tagId)
    options.unshift({
      value: binding.tagId,
      label: existingTag
        ? `Tag 型別不符（${tagLabel(existingTag)}）`
        : `Tag 不存在（${binding.tagId}）`,
      disabled: true,
    })
  }
  return options
}
