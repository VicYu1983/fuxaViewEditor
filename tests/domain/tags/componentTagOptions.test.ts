import { describe, expect, it } from 'vitest'
import type { IndexedTag } from '../../../src/domain/tags/index'
import {
  buildComponentTagOptions,
  buildMultiStateTagOptions,
} from '../../../src/domain/tags/componentTagOptions'

function tag(id: string, name: string, type = 'Bool'): IndexedTag {
  return {
    id,
    name,
    type,
    memaddress: '000000',
    deviceId: 'dev',
    deviceName: 'DevA',
    floor: '',
    record: {},
  } as unknown as IndexedTag
}

const tags = [tag('b1', 'Pump'), tag('n1', 'Temp', 'number')]

describe('buildComponentTagOptions', () => {
  it('labels tags and restricts icon templates to boolean tags', () => {
    expect(buildComponentTagOptions(tags, { template: 'rect' })).toEqual([
      { value: 'b1', label: 'DevA / Pump (Bool)', disabled: false },
      { value: 'n1', label: 'DevA / Temp (number)', disabled: false },
    ])
    expect(buildComponentTagOptions(tags, { template: 'icon-pair' })).toEqual([
      { value: 'b1', label: 'DevA / Pump (Bool)', disabled: false },
      { value: 'n1', label: 'DevA / Temp (number)', disabled: true },
    ])
  })

  it('prepends a disabled placeholder when the bound tag is missing', () => {
    expect(buildComponentTagOptions(tags, { tagId: 'gone', template: 'rect' })[0]).toEqual({
      value: 'gone',
      label: 'Tag 不存在（gone）',
      disabled: true,
    })
  })
})

describe('buildMultiStateTagOptions', () => {
  it('offers only boolean tags and disables tags bound to other states', () => {
    const options = buildMultiStateTagOptions(
      tags,
      [{ stateKey: 's1', tagId: 'b1' }, { stateKey: 's2', tagId: '' }],
      's2',
    )
    expect(options).toEqual([
      { value: 'b1', label: 'DevA / Pump (Bool)', disabled: true },
    ])
  })

  it('explains conflicting and missing state bindings', () => {
    expect(buildMultiStateTagOptions(
      tags,
      [{ stateKey: 's1', tagId: 'n1' }],
      's1',
    )[0]).toEqual({
      value: 'n1',
      label: 'Tag 型別不符（DevA / Temp (number)）',
      disabled: true,
    })
    expect(buildMultiStateTagOptions(
      tags,
      [{ stateKey: 's1', tagId: 'gone' }],
      's1',
    )[0]).toEqual({
      value: 'gone',
      label: 'Tag 不存在（gone）',
      disabled: true,
    })
  })
})
