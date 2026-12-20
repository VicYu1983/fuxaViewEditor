export function matchesTagQuery(fields: readonly string[], query: string): boolean {
  const normalizedQuery = query.trim().toLocaleLowerCase()
  if (!normalizedQuery) return true
  return fields.join(' ').toLocaleLowerCase().includes(normalizedQuery)
}
