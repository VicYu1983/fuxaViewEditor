// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
  makeGeneratedComponent,
  makeMultiStateIcon,
  makePairIcon,
  makePlan,
  makePlanComponent,
  makeSingleIcon,
  makeTag,
} from '../../helpers/uiFixtures'
import { AutoViewPlanEditor } from '../../../src/ui/view/AutoViewPlanEditor'
import { AutoViewPreview } from '../../../src/ui/view/AutoViewPreview'
import { AutoViewRules } from '../../../src/ui/view/AutoViewRules'
import { MultiStateBindings } from '../../../src/ui/view/MultiStateBindings'
import {
  DEFAULT_AUTO_VIEW_MAPPING,
  UNCLASSIFIED_VIEW_NAME,
  type AutoViewClassification,
} from '../../../src/domain/views/autoViewMapping'
import { DEFAULT_AUTO_STATE_MAPPING } from '../../../src/domain/views/autoViewStateMapping'
import type { AutoViewPlanSummary } from '../../../src/domain/views/autoViewComponentPlans'
import type { AutoViewPreviewGroup } from '../../../src/domain/views/autoViewDialog'
import { BA_DISCONNECT_VIEW_NAME } from '../../../src/domain/views/baDisconnectView'

const EMPTY_SUMMARY: AutoViewPlanSummary = {
  deviceCount: 0,
  matchedDeviceCount: 0,
  warningDeviceCount: 0,
  multiComponentCount: 0,
  pairComponentCount: 0,
  singleIconComponentCount: 0,
  switchComponentCount: 0,
  rectComponentCount: 0,
}

describe('AutoViewRules', () => {
  it('lists the fixed classification and state keyword tables', () => {
    render(<AutoViewRules />)

    expect(screen.getByText('分類對應表')).toBeTruthy()
    expect(screen.getByText('狀態關鍵字對應表')).toBeTruthy()
    for (const [index, group] of DEFAULT_AUTO_VIEW_MAPPING.entries()) {
      expect(screen.getByText(`${index + 1}. ${group.name}`)).toBeTruthy()
      expect(screen.getByText(group.keywords.join('、'))).toBeTruthy()
    }
    for (const [index, group] of DEFAULT_AUTO_STATE_MAPPING.entries()) {
      expect(screen.getByText(`${index + 1}. ${group.state}`)).toBeTruthy()
    }
    expect(screen.getByText(new RegExp(UNCLASSIFIED_VIEW_NAME))).toBeTruthy()
  })
})

describe('AutoViewPlanEditor', () => {
  const plan = makePlan({
    iconId: 'icon-1',
    autoIconId: 'icon-1',
    autoIconName: 'pump',
    warnings: ['圖示缺漏'],
    tags: [
      makeTag({ id: 't1', name: 'Tag1' }),
      makeTag({ id: 't2', name: 'Tag2' }),
      makeTag({ id: 't3', name: 'Tag3' }),
      makeTag({ id: 't4', name: 'Tag4' }),
      makeTag({ id: 't5', name: 'Tag5' }),
      makeTag({ id: 't6', name: 'Tag6' }),
      makeTag({ id: 't7', name: 'Tag7' }),
    ],
  })
  const groups: AutoViewPreviewGroup[] = [
    { viewKey: '消防系統', name: '消防系統', plans: [plan] },
  ]

  it('shows loading and error alerts and renders matched plans', () => {
    const onIconOverrideChange = vi.fn()
    render(
      <AutoViewPlanEditor
        iconLibrary={[makeSingleIcon('icon-1', 'pump')]}
        iconLibraryLoading
        iconLibraryError="載入失敗"
        editablePlans={[plan]}
        editableSummary={{ ...EMPTY_SUMMARY, deviceCount: 1, matchedDeviceCount: 1, warningDeviceCount: 1 }}
        matchedPlanCount={1}
        matchedViewPlans={groups}
        unmatchedViewPlans={[]}
        onIconOverrideChange={onIconOverrideChange}
      />,
    )

    expect(screen.getByText('正在載入預設圖示庫')).toBeTruthy()
    expect(screen.getByText('預設圖示庫載入失敗')).toBeTruthy()
    expect(screen.getByText('載入失敗')).toBeTruthy()
    expect(screen.getByText('檢視／調整 1 個裝置（已配對 1，警告 1）')).toBeTruthy()
    expect(screen.getAllByText('pump').length).toBeGreaterThan(0)
    expect(screen.getByText('圖示缺漏')).toBeTruthy()
    expect(screen.getByText('Tag1、Tag2、Tag3、Tag4、Tag5、Tag6…（共 7 筆）')).toBeTruthy()
    expect(screen.getByRole('combobox', { name: 'pump 圖示組' })).toBeTruthy()
    expect(screen.queryByText('沒有已配對圖示的裝置。')).toBeNull()
  })

  it('shows empty states for both tabs when no plans are matched', () => {
    const { rerender } = render(
      <AutoViewPlanEditor
        iconLibrary={[]}
        iconLibraryLoading={false}
        editablePlans={[]}
        editableSummary={EMPTY_SUMMARY}
        matchedPlanCount={0}
        matchedViewPlans={[]}
        unmatchedViewPlans={[]}
        onIconOverrideChange={vi.fn()}
      />,
    )

    expect(screen.getByText('沒有已配對圖示的裝置。')).toBeTruthy()
    fireEvent.click(screen.getByRole('tab', { name: '找不到對應 0' }))
    expect(screen.getByText('所有裝置都已配對圖示。')).toBeTruthy()

    rerender(
      <AutoViewPlanEditor
        iconLibrary={[]}
        iconLibraryLoading={false}
        editablePlans={[plan]}
        editableSummary={{ ...EMPTY_SUMMARY, deviceCount: 1 }}
        matchedPlanCount={0}
        matchedViewPlans={[]}
        unmatchedViewPlans={groups}
        onIconOverrideChange={vi.fn()}
      />,
    )
    expect(screen.getAllByText('pump').length).toBeGreaterThan(0)
  })
})

describe('AutoViewPreview', () => {
  const tag = makeTag()
  const plan = makePlan({ iconId: 'icon-1', components: [makePlanComponent('pair')] })
  const classification: AutoViewClassification = {
    groups: [{ name: '消防系統', keywords: ['消防'], tags: [tag] }],
    unclassified: [],
    ambiguous: [],
  }

  it('summarizes eligible tags, BA stations, exclusions and preview rows', () => {
    const { rerender } = render(
      <AutoViewPreview
        eligibleTagCount={1}
        baStations={[makeTag({ id: 'ba-1', name: 'BA Station' })]}
        baIcon={makePairIcon('router', '路由器')}
        excludedParts={['自動補位']}
        effectiveViewCount={2}
        totalSummary={{ ...EMPTY_SUMMARY, deviceCount: 1, matchedDeviceCount: 1, pairComponentCount: 1 }}
        classification={classification}
        viewPlans={[
          { viewKey: '消防系統', name: '消防系統', plans: [plan] },
          { viewKey: '__unclassified__', name: UNCLASSIFIED_VIEW_NAME, plans: [] },
        ]}
        baPlans={[plan]}
      />,
    )

    expect(screen.getByText(/可分類 Tag 1 筆；BA 站點 1 筆（自動附加 BA模組狀態）/)).toBeTruthy()
    expect(screen.getByText(/已排除 自動補位/)).toBeTruthy()
    expect(screen.getByText(/將建立 2 個 View。/)).toBeTruthy()
    expect(screen.getByText(/多狀態 0、正常／告警 1、Switch 0、矩形 0。/)).toBeTruthy()
    expect(screen.getByText('消防系統')).toBeTruthy()
    expect(screen.getByText('正常／告警 1')).toBeTruthy()
    expect(screen.getAllByText('BA模組狀態').length).toBeGreaterThan(0)
    expect(screen.getByText(/固定使用「路由器」，true 顯示告警；正常／告警 1/)).toBeTruthy()

    rerender(
      <AutoViewPreview
        eligibleTagCount={0}
        baStations={[]}
        excludedParts={[]}
        effectiveViewCount={0}
        totalSummary={EMPTY_SUMMARY}
        classification={{ groups: [], unclassified: [], ambiguous: [] }}
        viewPlans={[]}
        baPlans={[]}
      />,
    )
    expect(screen.getByText('目前沒有可加入的 Tag；套用後會建立一個空白 MainView。')).toBeTruthy()
  })

  it('renders unclassified and ambiguous rows and warns when the BA icon is missing', () => {
    render(
      <AutoViewPreview
        eligibleTagCount={2}
        baStations={[makeTag({ id: 'ba-1', name: 'BA Station' })]}
        excludedParts={[]}
        effectiveViewCount={1}
        totalSummary={{ ...EMPTY_SUMMARY, deviceCount: 1, warningDeviceCount: 1 }}
        classification={{
          groups: [{ name: '', keywords: [], tags: [tag] }],
          unclassified: [makeTag({ id: 'other', name: '其他 Tag' })],
          ambiguous: [{ tag, groupNames: ['消防系統', '風機系統'] }],
        }}
        viewPlans={[
          { viewKey: '__unclassified__', name: UNCLASSIFIED_VIEW_NAME, plans: [] },
        ]}
        baPlans={[]}
      />,
    )

    expect(screen.getByText('（未命名分類 1）')).toBeTruthy()
    expect(screen.getAllByText(UNCLASSIFIED_VIEW_NAME).length).toBeGreaterThan(0)
    expect(screen.getByText(/圖示庫找不到「路由器」/)).toBeTruthy()
    expect(screen.getByText('1 個 Tag 同時符合多組')).toBeTruthy()
    expect(screen.getByText('已依列表順序歸入第一組，例如：Pump Run → 消防系統')).toBeTruthy()
    expect(screen.getByText(/BA 站點 1 筆（自動附加 BA模組狀態）/)).toBeTruthy()
    expect(BA_DISCONNECT_VIEW_NAME).toBe('BA模組狀態')
  })
})

describe('MultiStateBindings', () => {
  const component = makeGeneratedComponent({
    multiIconSetId: 'multi-1',
    multiStateBindings: [
      { stateKey: 'running', iconId: 'multi-1-running', tagId: 'tag-1', shapeId: 'SHE-1' },
      { stateKey: 'stopped', iconId: 'multi-1-stopped', tagId: '', shapeId: 'SHE-2' },
    ],
  })

  it('shows state definitions and bound tags', () => {
    render(
      <MultiStateBindings
        viewId="view-1"
        component={component}
        tags={[makeTag(), makeTag({ id: 'tag-2', name: 'Pump Stop' })]}
        iconLibrary={[makeMultiStateIcon()]}
        onUpdateMultiStateBinding={vi.fn()}
      />,
    )

    expect(screen.getByText('多狀態 Tag 綁定')).toBeTruthy()
    expect(screen.getByText('優先 1 · 運轉')).toBeTruthy()
    expect(screen.getByText('優先 2 · 停止')).toBeTruthy()
    expect(screen.getByRole('combobox', { name: '運轉 狀態 Tag' })).toBeTruthy()
    expect(screen.getByRole('combobox', { name: '停止 狀態 Tag' })).toBeTruthy()
    expect(screen.getByText('優先順序依圖示庫狀態列表設定；同一元件不可重複綁定 Tag。')).toBeTruthy()
  })

  it('reports a missing multi-state icon set', () => {
    render(
      <MultiStateBindings
        viewId="view-1"
        component={{ ...component, multiIconSetId: 'missing', multiStateBindings: [] }}
        tags={[]}
        iconLibrary={[]}
        onUpdateMultiStateBinding={vi.fn()}
      />,
    )

    expect(screen.getByText('找不到多狀態圖示組「missing」。')).toBeTruthy()
  })
})
