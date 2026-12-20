export function isIntegerInRange(value: unknown, min: number, max: number): boolean {
  const numeric = Number(value)
  return Number.isSafeInteger(numeric) && numeric >= min && numeric <= max
}
