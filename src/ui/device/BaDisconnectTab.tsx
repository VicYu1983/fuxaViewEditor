import { useMemo, useRef, useState } from 'react'
import { Alert, Button, Input, InputNumber, Space, Table, Tag, Typography } from 'antd'
import type { TableColumnsType } from 'antd'
import type { BaDisconnectStation } from '../../domain/baDisconnect/settings'
import { readBaDisconnectSettings } from '../../domain/baDisconnect/settings'
import type { ParsedFuxaConfig } from '../../domain/config/types'
import { isRecord } from '../../domain/config/validateFuxaConfig'
import { readModbusDevices } from '../../domain/devices/readModbusDevices'
import { buildTagIndex } from '../../domain/tags/index'
import {
  collectUsedBaAddresses,
  nextBaStationAddress,
} from '../../features/baDisconnect/createBaDisconnectTags'

const { Text, Title } = Typography

export interface BaDisconnectCreateRequest {
  deviceId: string
  stations: Array<{ name: string; address: number | null }>
}

export type BaDisconnectCreatedStation = BaDisconnectStation

export interface BaDisconnectTabProps {
  config: ParsedFuxaConfig | null
  onCreate: (request: BaDisconnectCreateRequest) => BaDisconnectCreatedStation[] | null
}

interface StationRow {
  key: string
  name: string
  address: number | null
  tagId: string
}

function buildInitialRows(config: ParsedFuxaConfig | null): StationRow[] {
  if (!config) return []
  const settings = readBaDisconnectSettings(config.rawConfig)
  if (!settings.stations.length) return []
  const device = isRecord(config.rawConfig.devices)
    ? config.rawConfig.devices[settings.deviceId]
    : undefined
  const deviceTags = isRecord(device) && isRecord(device.tags) ? device.tags : {}
  return settings.stations.map((station, index) => ({
    key: `stored-${index}`,
    name: station.name,
    address: station.address,
    tagId: isRecord(deviceTags[station.tagId]) ? station.tagId : '',
  }))
}

export function BaDisconnectTab({ config, onCreate }: BaDisconnectTabProps) {
  const [rows, setRows] = useState<StationRow[]>(() => buildInitialRows(config))
  const nextKey = useRef(0)

  const modbusDevices = useMemo(
    () => (config ? readModbusDevices(config.rawConfig.devices) : []),
    [config],
  )
  const soleDevice = modbusDevices.length === 1 ? modbusDevices[0] : null
  const deviceProblem = modbusDevices.length === 0
    ? '此專案沒有 ModbusTCP 設備，無法建立斷線 Tag。'
    : modbusDevices.length > 1
      ? `此專案有 ${modbusDevices.length} 台 ModbusTCP 設備；目前僅支援單一 BA 總線，已停用建立。`
      : null

  function addRow() {
    if (!soleDevice) return
    const usedNames = new Set<string>()
    if (config) {
      for (const tag of buildTagIndex(config.rawConfig).values()) {
        const name = tag.name.trim().toLocaleLowerCase()
        if (name) usedNames.add(name)
      }
    }
    for (const row of rows) {
      const name = row.name.trim().toLocaleLowerCase()
      if (name) usedNames.add(name)
    }
    let index = 1
    while (usedNames.has(`站點${index}`.toLocaleLowerCase())) index += 1

    const usedAddresses = collectUsedBaAddresses(
      config?.rawConfig ?? null,
      soleDevice.id,
      rows.map((row) => row.address),
    )
    nextKey.current += 1
    setRows((current) => [...current, {
      key: `draft-${nextKey.current}`,
      name: `站點${index}`,
      address: nextBaStationAddress(usedAddresses),
      tagId: '',
    }])
  }

  function updateRow(key: string, patch: Partial<Pick<StationRow, 'name' | 'address'>>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...patch } : row)))
  }

  function removeRow(key: string) {
    setRows((current) => current.filter((row) => row.key !== key || row.tagId))
  }

  function createTags() {
    if (!soleDevice) return
    const drafts = rows.filter((row) => !row.tagId)
    if (!drafts.length) return
    const created = onCreate({
      deviceId: soleDevice.id,
      stations: drafts.map((row) => ({ name: row.name, address: row.address })),
    })
    if (!created) return
    setRows((current) => current.map((row) => {
      if (row.tagId) return row
      const match = created.find(
        (station) => station.name === row.name.trim() && station.address === row.address,
      )
      return match ? { ...row, name: match.name, tagId: match.tagId } : row
    }))
  }

  const columns: TableColumnsType<StationRow> = [
    {
      title: '名稱',
      dataIndex: 'name',
      render: (_, row, index) => (
        <Input
          aria-label={`站臺名稱 ${index + 1}`}
          value={row.name}
          disabled={Boolean(row.tagId)}
          onChange={(event) => updateRow(row.key, { name: event.target.value })}
        />
      ),
    },
    {
      title: '位址',
      dataIndex: 'address',
      width: 140,
      render: (_, row) => (
        <InputNumber
          aria-label={`站臺位址 ${row.name || row.key}`}
          min={0}
          max={65535}
          precision={0}
          value={row.address}
          disabled={Boolean(row.tagId)}
          onChange={(value) => updateRow(row.key, { address: value })}
          style={{ width: '100%' }}
        />
      ),
    },
    {
      title: '狀態',
      dataIndex: 'tagId',
      width: 100,
      render: (tagId: string) => (
        tagId ? <Tag color="green">已建立</Tag> : <Tag>未建立</Tag>
      ),
    },
    {
      title: '操作',
      key: 'actions',
      width: 90,
      render: (_, row) => (
        <Button
          danger
          size="small"
          disabled={Boolean(row.tagId)}
          onClick={() => removeRow(row.key)}
        >
          移除
        </Button>
      ),
    },
  ]

  const draftCount = rows.filter((row) => !row.tagId).length

  return (
    <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
      <div>
        <Title level={5}>創立特BA模組斷綫設定</Title>
        <Text type="secondary">
          Node-RED 以 FC15 寫入此 BA 總線設備的 Coil 區段；值為 true 代表該站臺斷線。
          位址固定從 3001 起，允許跳號。
        </Text>
      </div>
      <Alert
        type="info"
        showIcon
        title="本頁只建立站臺斷線 Tag"
        description="斷線告警與 View 指示元件尚未包含在此頁。"
      />
      {deviceProblem
        ? <Alert type="warning" showIcon title={deviceProblem} />
        : (
            <Text type="secondary">
              建立於：{typeof soleDevice?.record.name === 'string' ? soleDevice.record.name : soleDevice?.id}
            </Text>
          )}
      <Table<StationRow>
        rowKey="key"
        size="small"
        pagination={false}
        columns={columns}
        dataSource={rows}
        locale={{ emptyText: '尚未新增站臺' }}
      />
      <Space>
        <Button onClick={addRow} disabled={Boolean(deviceProblem)}>新增站臺</Button>
        <Button
          type="primary"
          onClick={createTags}
          disabled={Boolean(deviceProblem) || draftCount === 0}
        >
          建立斷線 Tag{draftCount > 0 ? `（${draftCount}）` : ''}
        </Button>
      </Space>
    </Space>
  )
}
