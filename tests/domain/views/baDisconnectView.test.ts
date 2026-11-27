import { describe, expect, it } from 'vitest'
import type { FuxaConfig } from '../../../src/domain/config/types'
import type { IconPair } from '../../../src/domain/icons/iconLibrary'
import { buildTagIndex } from '../../../src/domain/tags/index'
import {
  BA_DISCONNECT_VIEW_NAME,
  baStationLabel,
  buildBaDisconnectPlans,
  findBaDisconnectIcon,
  resolveBaDisconnectStationTags,
} from '../../../src/domain/views/baDisconnectView'

const routerIcon: IconPair = {
  id: 'icon_router',
  name: '路由器',
  type: 'pair',
  normal: { id: 'icon_router-normal', mimeType: 'image/png', dataUrl: 'data:image/png;base64,AA' },
  alarm: { id: 'icon_router-alarm', mimeType: 'image/png', dataUrl: 'data:image/png;base64,BB' },
}

function makeConfig(tags: Record<string, Record<string, unknown>>, settings?: unknown): FuxaConfig {
  return {
    devices: { ba: { id: 'ba', name: 'BA', type: 'ModbusTCP', tags } },
    hmi: { views: [] },
    extra: { fuxaSetting: settings === undefined ? {} : { baDisconnect: settings } },
  } as unknown as FuxaConfig
}

describe('BA disconnect auto view', () => {
  it('appends the suffix only when the station name does not already contain it', () => {
    expect(baStationLabel('站點1')).toBe('站點1-斷綫')
    expect(baStationLabel(' 站點1-斷綫 ')).toBe('站點1-斷綫')
    expect(baStationLabel('站點1-斷線')).toBe('站點1-斷線')
    expect(baStationLabel('站點1-B3F_SA-斷綫')).toBe('站點1-B3F_SA-斷綫')
  })

  it('resolves stations from settings in creation order and skips missing tags', () => {
    const config = makeConfig({
      t1: { id: 't1', name: '站點1', type: 'Bool', memaddress: '000000', address: 3002 },
      t2: { id: 't2', name: '站點2', type: 'Bool', memaddress: '000000', address: 3001 },
    }, {
      deviceId: 'ba',
      stations: [
        { name: '站點1', address: 3002, tagId: 't1' },
        { name: '已刪除', address: 3003, tagId: 'gone' },
        { name: '站點2', address: 3001, tagId: 't2' },
      ],
    })

    const tags = resolveBaDisconnectStationTags(config, [...buildTagIndex(config).values()])
    expect(tags.map((tag) => tag.id)).toEqual(['t1', 't2'])
  })

  it('falls back to Bool coils at 3001+ whose names contain 斷綫', () => {
    const config = makeConfig({
      t1: { id: 't1', name: '站點5-斷綫', type: 'Bool', memaddress: '000000', address: 3005 },
      t2: { id: 't2', name: '站點1-斷綫', type: 'Bool', memaddress: '000000', address: 3001 },
      t3: { id: 't3', name: '站點2', type: 'Bool', memaddress: '000000', address: 3002 },
      t4: { id: 't4', name: '站點3-斷綫', type: 'Bool', memaddress: '400000', address: 3003 },
      t5: { id: 't5', name: '站點4-斷綫', type: 'Number', memaddress: '000000', address: 3004 },
      t6: { id: 't6', name: '站點6-斷綫', type: 'Bool', memaddress: '000000', address: 2000 },
    })

    const tags = resolveBaDisconnectStationTags(config, [...buildTagIndex(config).values()])
    expect(tags.map((tag) => tag.id)).toEqual(['t2', 't1'])
  })

  it('builds one pair plan per station with fixed router icons', () => {
    const config = makeConfig({
      t1: { id: 't1', name: '站點1', type: 'Bool', memaddress: '000000', address: 3001 },
    })
    const tags = [...buildTagIndex(config).values()]
    const plans = buildBaDisconnectPlans(tags, routerIcon)

    expect(plans).toHaveLength(1)
    expect(plans[0]).toMatchObject({
      viewKey: BA_DISCONNECT_VIEW_NAME,
      base: '站點1-斷綫',
      autoIconId: 'icon_router',
      iconId: 'icon_router',
      components: [{
        kind: 'pair',
        label: '站點1-斷綫',
        tagIds: ['t1'],
        normalIconId: 'icon_router-normal',
        alarmIconId: 'icon_router-alarm',
      }],
    })
    expect(plans[0]?.components[0]?.invertIconState).toBeUndefined()
  })

  it('finds the router pair in the icon library', () => {
    expect(findBaDisconnectIcon([
      { id: 'single', name: '路由器', mimeType: 'image/png', dataUrl: 'data:image/png;base64,AA' },
      routerIcon,
    ])?.id).toBe('icon_router')
    expect(findBaDisconnectIcon([])).toBeUndefined()
  })
})
