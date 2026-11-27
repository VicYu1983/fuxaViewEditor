import { describe, expect, it } from 'vitest'
import { toSimplifiedChinese } from '../../../src/domain/shared/chineseVariants'

describe('toSimplifiedChinese', () => {
  it('converts the traditional forms used by the auto view keywords', () => {
    expect(toSimplifiedChinese('發電機電梯紅外線通訊離線照明燈')).toBe(
      '发电机电梯红外线通讯离线照明灯',
    )
    expect(toSimplifiedChinese('B1F消防泵運轉(NC)')).toBe('B1F消防泵运转(NC)')
  })

  it('leaves simplified characters, ASCII, and digits untouched', () => {
    expect(toSimplifiedChinese('B1F 消防泵 123')).toBe('B1F 消防泵 123')
  })
})
