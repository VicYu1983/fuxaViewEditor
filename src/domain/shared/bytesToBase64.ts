const CHUNK_SIZE = 0x8000

/** 瀏覽器 Base64 編碼的唯一封裝；其餘模組不得直接使用 btoa。 */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += CHUNK_SIZE) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + CHUNK_SIZE))
  }
  // eslint-disable-next-line no-restricted-globals -- Base64 全域集中封裝於此檔
  return btoa(binary)
}

export function base64ToBytes(base64: string): Uint8Array {
  // eslint-disable-next-line no-restricted-globals -- Base64 全域集中封裝於此檔
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return bytes
}
