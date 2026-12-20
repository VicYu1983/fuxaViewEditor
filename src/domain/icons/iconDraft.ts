export interface IconDraftTypeInput {
  type: string
  name: string
  singleFile: unknown
  normalFile: unknown
  alarmFile: unknown
  multiStateDrafts: readonly { name: string; file: unknown }[]
}

export function isIconDraftReady(draft: IconDraftTypeInput, canEdit: boolean): boolean {
  if (!canEdit || !draft.name.trim()) return false
  if (draft.type === 'single') return Boolean(draft.singleFile)
  if (draft.type === 'pair') return Boolean(draft.normalFile && draft.alarmFile)
  if (!draft.normalFile) return false
  if (draft.multiStateDrafts.some((state) => !state.file || !state.name.trim())) return false
  const uniqueNames = new Set(
    draft.multiStateDrafts.map((state) => state.name.trim().toLocaleLowerCase()),
  )
  return uniqueNames.size === draft.multiStateDrafts.length
}
