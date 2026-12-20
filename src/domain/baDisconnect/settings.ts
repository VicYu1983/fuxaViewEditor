import type { FuxaConfig } from '../config/types'
import {
  getToolSettings,
  readToolSettingsForWrite,
  TOOL_SETTINGS_KEY,
} from '../config/toolSettings'
import { isRecord } from '../shared/isRecord'

export const BA_DISCONNECT_SETTINGS_KEY = 'baDisconnect'

export interface BaDisconnectStation {
  name: string
  address: number
  tagId: string
}

export interface BaDisconnectSettings {
  deviceId: string
  stations: BaDisconnectStation[]
}

/** 寬鬆讀取：缺少或格式錯誤的設定一律視為尚未建立。 */
export function readBaDisconnectSettings(config: unknown): BaDisconnectSettings {
  const raw = getToolSettings(config)?.[BA_DISCONNECT_SETTINGS_KEY]
  if (!isRecord(raw)) return { deviceId: '', stations: [] }
  return {
    deviceId: typeof raw.deviceId === 'string' ? raw.deviceId : '',
    stations: Array.isArray(raw.stations)
      ? raw.stations.flatMap((station) => {
          if (!isRecord(station)
              || typeof station.name !== 'string'
              || !station.name.trim()
              || typeof station.address !== 'number'
              || !Number.isSafeInteger(station.address)
              || station.address < 0
              || station.address > 65535
              || typeof station.tagId !== 'string'
              || !station.tagId) {
            return []
          }
          return [{
            name: station.name,
            address: station.address,
            tagId: station.tagId,
          }]
        })
      : [],
  }
}

export function saveBaDisconnectSettings(
  config: FuxaConfig,
  settings: BaDisconnectSettings,
): void {
  const { extra, toolSettings } = readToolSettingsForWrite(config, '儲存斷線設定')
  config.extra = extra
  extra[TOOL_SETTINGS_KEY] = {
    ...toolSettings,
    [BA_DISCONNECT_SETTINGS_KEY]: {
      deviceId: settings.deviceId,
      stations: settings.stations,
    },
  }
}
