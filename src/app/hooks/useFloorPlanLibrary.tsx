import { useMemo, useState } from 'react'
import type { MessageInstance } from 'antd/es/message/interface'
import type { BuildingFloor } from '../../domain/buildingFloors/buildingFloors'
import type { ExportViewModel } from '../../domain/config/prepareFuxaConfigExport'
import type { ParsedFuxaConfig } from '../../domain/config/types'
import {
  createFloorPlanDataUrl,
  createFloorPlanImage,
  floorPlanKeyForView,
  getFloorPlanLibrary,
  saveFloorPlanLibrary,
  type FloorPlanLibrary,
} from '../../domain/floorPlans/floorPlanLibrary'
import { getErrorMessage } from '../../domain/shared/getErrorMessage'
import { FloorPlanLibraryDialog } from '../../ui/floorPlans/FloorPlanLibraryDialog'

export interface UseFloorPlanLibraryOptions {
  config: ParsedFuxaConfig | null
  models: Map<string, ExportViewModel>
  modifiedViewIds: ReadonlySet<string>
  buildingFloorGroups: Map<string, BuildingFloor[]>
  messageApi: MessageInstance
  commitDocumentEdit: (
    base: ParsedFuxaConfig,
    nextRaw: ParsedFuxaConfig['rawConfig'],
    nextModels?: Map<string, ExportViewModel>,
    nextModifiedViewIds?: Set<string>,
  ) => void
}

export function useFloorPlanLibrary({
  config,
  models,
  modifiedViewIds,
  buildingFloorGroups,
  messageApi,
  commitDocumentEdit,
}: UseFloorPlanLibraryOptions) {
  const [floorPlanLibraryOpen, setFloorPlanLibraryOpen] = useState(false)
  const floorPlanLibrary = useMemo(
    () => config ? getFloorPlanLibrary(config.rawConfig) : {},
    [config],
  )

  function openFloorPlanLibrary() {
    setFloorPlanLibraryOpen(true)
  }

  function commitFloorPlanLibrary(nextLibrary: FloorPlanLibrary, floorKey: string) {
    if (!config) return
    const nextConfig = structuredClone(config.rawConfig)
    saveFloorPlanLibrary(nextConfig, nextLibrary)
    // Plan changes are not auto-detected by export, so mark every plan view on this floor for re-apply.
    const affectedIds = new Set(modifiedViewIds)
    for (const view of config.views) {
      if (floorPlanKeyForView(view.name) === floorKey && models.get(view.id)?.floorPlan === true) {
        affectedIds.add(view.id)
      }
    }
    commitDocumentEdit(config, nextConfig, undefined, affectedIds)
  }

  async function handleSetFloorPlan(floorKey: string, file: File): Promise<boolean> {
    if (!config) return false
    try {
      if (file.type !== 'image/png') throw new Error('平面圖只接受 PNG 圖片。')
      const image = createFloorPlanImage(
        createFloorPlanDataUrl(new Uint8Array(await file.arrayBuffer())),
      )
      commitFloorPlanLibrary({ ...floorPlanLibrary, [floorKey]: image }, floorKey)
      messageApi.success('已更新平面圖。')
      return true
    } catch (error) {
      messageApi.error(`設定平面圖失敗：${getErrorMessage(error)}`)
      return false
    }
  }

  function handleRemoveFloorPlan(floorKey: string) {
    const nextLibrary = { ...floorPlanLibrary }
    delete nextLibrary[floorKey]
    commitFloorPlanLibrary(nextLibrary, floorKey)
    messageApi.success('已移除平面圖。')
  }

  const floorPlanLibraryDialog = (
    <FloorPlanLibraryDialog
      open={floorPlanLibraryOpen}
      onClose={() => setFloorPlanLibraryOpen(false)}
      canEdit={Boolean(config)}
      floorGroups={buildingFloorGroups}
      library={floorPlanLibrary}
      onSetPlan={handleSetFloorPlan}
      onRemovePlan={handleRemoveFloorPlan}
    />
  )

  return {
    floorPlanLibrary,
    floorPlanLibraryDialog,
    openFloorPlanLibrary,
  }
}
