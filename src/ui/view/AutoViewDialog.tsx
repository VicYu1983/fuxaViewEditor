import { useMemo, useState } from 'react'
import {
  Alert,
  Button,
  Checkbox,
  Divider,
  Modal,
  Space,
} from 'antd'
import type { IconLibraryEntry, IconPair } from '../../domain/icons/iconLibrary'
import type { IndexedTag } from '../../domain/tags/index'
import {
  buildBaDisconnectPlans,
} from '../../domain/views/baDisconnectView'
import {
  classifyTagsForViews,
  DEFAULT_AUTO_VIEW_MAPPING,
  filterAutoViewTags,
} from '../../domain/views/autoViewMapping'
import {
  isAutoViewPlanMatched,
  summarizeAutoViewPlans,
  type AutoViewDevicePlan,
  type AutoViewIconOverrides,
} from '../../domain/views/autoViewComponentPlans'
import {
  buildAutoViewPreviewGroups,
  countAutoViewViewsToCreate,
  countExcludedAutoFilledTags,
  countNonBaSystemTags,
  filterPreviewGroupsByMatch,
} from '../../domain/views/autoViewDialog'
import { DEFAULT_AUTO_STATE_MAPPING } from '../../domain/views/autoViewStateMapping'
import { AutoViewPlanEditor } from './AutoViewPlanEditor'
import { AutoViewPreview } from './AutoViewPreview'
import { AutoViewRules } from './AutoViewRules'

export interface AutoViewApplyOptions {
  includeAutoFilled: boolean
  coilSwitchEnabled: boolean
  iconOverrides: AutoViewIconOverrides
}

export interface AutoViewDialogProps {
  open: boolean
  tags: readonly IndexedTag[]
  iconLibrary?: readonly IconLibraryEntry[]
  iconLibraryLoading?: boolean
  iconLibraryError?: string
  /** 已解析的 BA 站點 Tag；有值時預覽會多一列唯讀的 BA模組狀態。 */
  baStations?: readonly IndexedTag[]
  /** BA 站點固定使用的圖示；缺少時不建立 BA View。 */
  baIcon?: IconPair
  onApply: (options: AutoViewApplyOptions) => void
  onCancel: () => void
}

export function AutoViewDialog({
  open,
  tags,
  iconLibrary = [],
  iconLibraryLoading = false,
  iconLibraryError,
  baStations = [],
  baIcon,
  onApply,
  onCancel,
}: AutoViewDialogProps) {
  const [includeAutoFilled, setIncludeAutoFilled] = useState(false)
  const [coilSwitchEnabled, setCoilSwitchEnabled] = useState(true)
  const [iconOverrides, setIconOverrides] = useState<Record<string, string>>({})

  const baTagIds = useMemo(
    () => new Set(baStations.map((tag) => tag.id)),
    [baStations],
  )
  const nonBaTags = useMemo(
    () => tags.filter((tag) => !baTagIds.has(tag.id)),
    [tags, baTagIds],
  )
  const eligibleTags = useMemo(
    () => filterAutoViewTags(nonBaTags, includeAutoFilled),
    [nonBaTags, includeAutoFilled],
  )
  const systemTagCount = useMemo(
    () => countNonBaSystemTags(nonBaTags),
    [nonBaTags],
  )
  const classification = useMemo(
    () => classifyTagsForViews(eligibleTags, DEFAULT_AUTO_VIEW_MAPPING),
    [eligibleTags],
  )

  const viewPlans = useMemo(() => buildAutoViewPreviewGroups(classification, {
    stateMapping: DEFAULT_AUTO_STATE_MAPPING,
    icons: iconLibrary,
    coilSwitchEnabled,
    iconOverrides,
  }), [
    classification,
    iconLibrary,
    coilSwitchEnabled,
    iconOverrides,
  ])

  const baPlans = useMemo(
    () => (baStations.length > 0 && baIcon
      ? buildBaDisconnectPlans(baStations, baIcon)
      : []),
    [baStations, baIcon],
  )
  const editablePlans = useMemo(
    () => viewPlans.flatMap((view) => view.plans),
    [viewPlans],
  )
  const allPlans = useMemo(
    () => [...editablePlans, ...baPlans],
    [editablePlans, baPlans],
  )
  const totalSummary = useMemo(() => summarizeAutoViewPlans(allPlans), [allPlans])
  const editableSummary = useMemo(
    () => summarizeAutoViewPlans(editablePlans),
    [editablePlans],
  )
  const matchedViewPlans = useMemo(
    () => filterPreviewGroupsByMatch(viewPlans, true),
    [viewPlans],
  )
  const unmatchedViewPlans = useMemo(
    () => filterPreviewGroupsByMatch(viewPlans, false),
    [viewPlans],
  )
  const matchedPlanCount = useMemo(
    () => editablePlans.filter(isAutoViewPlanMatched).length,
    [editablePlans],
  )

  const baViewIncluded = baStations.length > 0 && baIcon !== undefined
  const excludedTagCount = countExcludedAutoFilledTags(nonBaTags, includeAutoFilled)
  const excludedParts = [
    excludedTagCount > 0 ? `${excludedTagCount} 筆自動補位 Tag` : '',
    systemTagCount > 0 ? `${systemTagCount} 個系統 Tag` : '',
  ].filter(Boolean)
  const willCreateCount = countAutoViewViewsToCreate(classification, baViewIncluded)
  const effectiveViewCount = Math.max(1, willCreateCount)

  function updateIconOverride(plan: AutoViewDevicePlan, value: string) {
    setIconOverrides((current) => ({ ...current, [plan.key]: value }))
  }

  return (
    <Modal
      open={open}
      title="一鍵配置"
      width={1040}
      onCancel={onCancel}
      destroyOnHidden
      footer={[
        <Button key="cancel" onClick={onCancel}>取消</Button>,
        <Button
          key="apply"
          type="primary"
          danger
          disabled={iconLibraryLoading}
          onClick={() => onApply({
            includeAutoFilled,
            coilSwitchEnabled,
            iconOverrides,
          })}
        >
          {`清除並建立 ${effectiveViewCount} 個 View`}
        </Button>,
      ]}
    >
      <Space orientation="vertical" size="middle" style={{ width: '100%' }}>
        <Alert
          type="warning"
          showIcon
          title="套用後會刪除目前所有 View"
          description="系統會依固定分類表重新建立 View 並加入 Tag 元件，同時依 Tag 名稱自動綁定狀態與圖示。尚未匯出的修改請先確認；套用後仍可使用 Undo 復原。"
        />

        <AutoViewRules />

        <Divider style={{ margin: 0 }} />

        <AutoViewPreview
          eligibleTagCount={eligibleTags.length}
          baStations={baStations}
          baIcon={baIcon}
          excludedParts={excludedParts}
          effectiveViewCount={effectiveViewCount}
          totalSummary={totalSummary}
          classification={classification}
          viewPlans={viewPlans}
          baPlans={baPlans}
        />

        <AutoViewPlanEditor
          iconLibrary={iconLibrary}
          iconLibraryLoading={iconLibraryLoading}
          iconLibraryError={iconLibraryError}
          editablePlans={editablePlans}
          editableSummary={editableSummary}
          matchedPlanCount={matchedPlanCount}
          matchedViewPlans={matchedViewPlans}
          unmatchedViewPlans={unmatchedViewPlans}
          onIconOverrideChange={updateIconOverride}
        />

        <Space size="large">
          <Checkbox
            checked={includeAutoFilled}
            onChange={(event) => setIncludeAutoFilled(event.target.checked)}
          >
            包含自動補位 Tag
          </Checkbox>
          <Checkbox
            checked={coilSwitchEnabled}
            onChange={(event) => setCoilSwitchEnabled(event.target.checked)}
          >
            Boolean Coil 建立 Switch
          </Checkbox>
        </Space>
      </Space>
    </Modal>
  )
}
