import type { FuxaConfig } from '../config/types'
import { isRecord } from '../shared/isRecord'
import { groupBuildingFloors, parseBuildingFloorName } from '../buildingFloors/buildingFloors'

const DEFAULT_NAVIGATION_ICON = 'dashboard'

function buildNavigationItems(config: FuxaConfig): Record<string, unknown>[] {
  const layout = isRecord(config.hmi.layout) ? config.hmi.layout : {}
  const navigation = isRecord(layout.navigation) ? layout.navigation : {}
  const existingIcons = new Map<string, string>()
  if (Array.isArray(navigation.items)) {
    for (const item of navigation.items) {
      if (isRecord(item) && typeof item.view === 'string' && typeof item.icon === 'string' && item.icon) {
        existingIcons.set(item.view, item.icon)
      }
    }
  }
  const views = config.hmi.views.flatMap((view) => (
    isRecord(view)
    && typeof view.id === 'string'
    && view.id
    && typeof view.name === 'string'
      ? [{ id: view.id, name: view.name }]
      : []
  ))
  const viewsById = new Map(views.map((view) => [view.id, view]))
  const floorGroups = groupBuildingFloors(views)
  const floorsByViewId = new Map(
    [...floorGroups.values()].flatMap((floors) => floors.map((floor) => [floor.id, floor] as const)),
  )
  const emittedSystems = new Set<string>()
  const customItems = Array.isArray(navigation.items)
    ? navigation.items.filter((item) => {
      if (!isRecord(item) || typeof item.view !== 'string') return true
      const target = viewsById.get(item.view)
      if (!target) return true
      const floor = floorsByViewId.get(item.view)
      const editorLabel = floor?.system ?? target.name
      return item.text !== editorLabel && item.text !== target.name && item.text !== target.id
    })
    : []

  const generatedItems = views.flatMap((view) => {
    const floor = floorsByViewId.get(view.id)
    if (floor) {
      if (emittedSystems.has(floor.system)) return []
      emittedSystems.add(floor.system)
      const lowestFloor = floorGroups.get(floor.system)?.[0]
      if (!lowestFloor) return []
      const icon = floorGroups.get(floor.system)
        ?.map((candidate) => existingIcons.get(candidate.id))
        .find((candidate): candidate is string => Boolean(candidate))
      return [{
        text: floor.system,
        view: lowestFloor.id,
        icon: existingIcons.get(lowestFloor.id) ?? icon ?? DEFAULT_NAVIGATION_ICON,
        image: '',
        permission: 0,
        children: [],
      }]
    }
    return [{
      text: view.name || view.id,
      view: view.id,
      icon: existingIcons.get(view.id) ?? DEFAULT_NAVIGATION_ICON,
      image: '',
      permission: 0,
      children: [],
    }]
  })
  return [...generatedItems, ...customItems.filter(isRecord)]
}

export function navigationNeedsSync(config: FuxaConfig): boolean {
  if (!isRecord(config.hmi.layout)) return false
  const current = isRecord(config.hmi.layout.navigation) ? config.hmi.layout.navigation.items : undefined
  return JSON.stringify(current) !== JSON.stringify(buildNavigationItems(config))
}

// Removes entries that still carry a view's pre-rename label, so the sync does not keep them as custom items.
export function removeRenamedViewNavigationItems(
  config: FuxaConfig,
  viewId: string,
  oldName: string,
): FuxaConfig {
  const layout = isRecord(config.hmi.layout) ? config.hmi.layout : undefined
  const navigation = layout && isRecord(layout.navigation) ? layout.navigation : undefined
  if (!navigation || !Array.isArray(navigation.items)) return config
  const oldLabels = new Set([oldName])
  const oldFloor = parseBuildingFloorName(oldName)
  if (oldFloor) oldLabels.add(oldFloor.system)
  const items = navigation.items.filter((item) => !(
    isRecord(item) && item.view === viewId && typeof item.text === 'string' && oldLabels.has(item.text)
  ))
  if (items.length === navigation.items.length) return config
  return {
    ...config,
    hmi: {
      ...config.hmi,
      layout: {
        ...layout,
        navigation: { ...navigation, items },
      },
    },
  }
}

// Rebuilds hmi.layout.navigation.items so every view has exactly one navigation entry.
export function syncNavigationItems(config: FuxaConfig): FuxaConfig {
  if (!isRecord(config.hmi.layout)) return config
  const layout = config.hmi.layout
  const current = isRecord(layout.navigation) ? layout.navigation.items : undefined
  const items = buildNavigationItems(config)
  if (JSON.stringify(current) === JSON.stringify(items)) return config
  const navigation = isRecord(layout.navigation) ? layout.navigation : {}
  return {
    ...config,
    hmi: {
      ...config.hmi,
      layout: {
        ...layout,
        navigation: { ...navigation, items },
      },
    },
  }
}
