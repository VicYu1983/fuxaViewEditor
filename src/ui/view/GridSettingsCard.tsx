import { Card, Select, Typography } from 'antd'
import type { GridSettings } from '../../domain/config/types'
import { ICON_SCALE_MAX, ICON_SCALE_MIN } from '../../domain/layout/gridSettings'
import { NumberField } from '../shared/NumberField'

const { Text } = Typography

type GridSettingsCardProps = {
  viewId: string
  grid: GridSettings
  onUpdateGrid: (viewId: string, update: Partial<GridSettings>) => void
}

type GridNumberKey =
  | 'columns'
  | 'originX'
  | 'originY'
  | 'gapX'
  | 'gapY'
  | 'iconScale'
  | 'labelOffset'
  | 'labelFontSize'

interface GridNumberFieldConfig {
  kind: 'number'
  key: GridNumberKey
  label: string
  ariaLabel?: string
  min?: number
  max?: number
  step?: number
  addonAfter?: string
}

interface GridLabelPositionFieldConfig {
  kind: 'labelPosition'
  label: string
}

type GridFieldConfig = GridNumberFieldConfig | GridLabelPositionFieldConfig

const GRID_FIELDS: readonly GridFieldConfig[] = [
  { kind: 'number', key: 'columns', label: '每列元件數', min: 1, max: 24, step: 1 },
  { kind: 'number', key: 'originX', label: '起點 X', min: 0 },
  { kind: 'number', key: 'originY', label: '起點 Y', min: 0 },
  { kind: 'number', key: 'gapX', label: '水平間距', min: 0 },
  { kind: 'number', key: 'gapY', label: '垂直間距', min: 0 },
  {
    kind: 'number',
    key: 'iconScale',
    label: '圖示大小（%）',
    ariaLabel: '圖示大小',
    min: ICON_SCALE_MIN,
    max: ICON_SCALE_MAX,
    step: 5,
    addonAfter: '%',
  },
  { kind: 'labelPosition', label: '標籤位置' },
  { kind: 'number', key: 'labelOffset', label: '標籤與圖示距離', min: 0 },
  { kind: 'number', key: 'labelFontSize', label: '標籤字級', min: 8, max: 72 },
]

const LABEL_POSITION_OPTIONS: { value: GridSettings['labelPosition']; label: string }[] = [
  { value: 'above', label: '上方' },
  { value: 'below', label: '下方' },
  { value: 'left', label: '左側' },
  { value: 'right', label: '右側' },
]

export function GridSettingsCard({ viewId, grid, onUpdateGrid }: GridSettingsCardProps) {
  return (
    <Card title="Grid 排版設定" className="view-details">
      <div className="grid-settings">
        {GRID_FIELDS.map((field) => {
          if (field.kind === 'labelPosition') {
            return (
              <label key={field.kind}>
                <Text>{field.label}</Text>
                <Select
                  aria-label={field.label}
                  value={grid.labelPosition}
                  options={LABEL_POSITION_OPTIONS}
                  onChange={(labelPosition: GridSettings['labelPosition']) => (
                    onUpdateGrid(viewId, { labelPosition })
                  )}
                />
              </label>
            )
          }
          return (
            <NumberField
              key={field.key}
              label={field.label}
              ariaLabel={field.ariaLabel}
              min={field.min}
              max={field.max}
              step={field.step}
              addonAfter={field.addonAfter}
              value={grid[field.key]}
              onChange={(value) => onUpdateGrid(viewId, { [field.key]: value })}
            />
          )
        })}
      </div>
    </Card>
  )
}
