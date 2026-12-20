import { getErrorMessage } from '../../domain/shared/getErrorMessage'

export function runEdit(edit: () => void, onError: (detail: string) => void): void {
  try {
    edit()
  } catch (error) {
    onError(getErrorMessage(error))
  }
}
