import { describe, expect, it } from 'vitest'
import { makePlan, makePlanComponent, makeTag } from '../../helpers/uiFixtures'
import { summaryText, tagSummary } from '../../../src/ui/view/autoViewFormat'

describe('autoViewFormat', () => {
  it('summarizes an empty tag list', () => {
    expect(tagSummary([])).toBe('沒有 Tag，不會建立')
  })

  it('joins tags and truncates after six names', () => {
    const two = [makeTag({ id: 'a', name: 'A' }), makeTag({ id: 'b', name: 'B' })]
    expect(tagSummary(two)).toBe('A、B')

    const seven = Array.from({ length: 7 }, (_, index) =>
      makeTag({ id: `t${index}`, name: `Tag${index + 1}` }))
    expect(tagSummary(seven)).toBe('Tag1、Tag2、Tag3、Tag4、Tag5、Tag6…（共 7 筆）')
  })

  it('reports no components when there are no plans', () => {
    expect(summaryText([])).toBe('沒有可建立的元件')
  })

  it('summarizes component kinds in a stable order', () => {
    const plan = makePlan({
      components: [
        makePlanComponent('rect'),
        makePlanComponent('switch'),
        makePlanComponent('icon'),
        makePlanComponent('pair'),
        makePlanComponent('multi'),
        makePlanComponent('rect'),
      ],
    })

    expect(summaryText([plan])).toBe('多狀態 1、正常／告警 1、一般圖示 1、Switch 1、矩形 2')
  })
})
