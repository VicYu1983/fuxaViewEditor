import { describe, expect, it } from 'vitest'
import { base64ToBytes, bytesToBase64 } from '../../../src/domain/shared/bytesToBase64'

describe('bytesToBase64', () => {
  it('round-trips arbitrary bytes', () => {
    const bytes = new Uint8Array([0, 1, 2, 127, 128, 254, 255])
    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes)
  })

  it('handles payloads larger than one chunk', () => {
    const bytes = new Uint8Array(0x8000 * 2 + 17).map((_, index) => index % 256)
    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes)
  })

  it('encodes empty input to an empty string', () => {
    expect(bytesToBase64(new Uint8Array())).toBe('')
    expect(base64ToBytes('')).toEqual(new Uint8Array())
  })
})
