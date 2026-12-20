import { useEffect, useState } from 'react'
import type { ExportViewModel } from '../../domain/config/prepareFuxaConfigExport'
import type { FuxaViewSummary, ParsedFuxaConfig } from '../../domain/config/types'
import { createPreviewState, type PreviewState } from '../../features/preview/createPreviewState'
import { createBrowserSvgDeps } from '../lib/browserSvgDeps'

interface PreviewSnapshot {
  result: PreviewState
  config: ParsedFuxaConfig
  models: Map<string, ExportViewModel>
  viewId: string
}

function buildSnapshot(
  config: ParsedFuxaConfig,
  selectedView: FuxaViewSummary,
  models: Map<string, ExportViewModel>,
): PreviewSnapshot {
  return {
    result: createPreviewState(config, selectedView, models, createBrowserSvgDeps()),
    config,
    models,
    viewId: selectedView.id,
  }
}

export interface UsePreviewOptions {
  config: ParsedFuxaConfig | null
  models: Map<string, ExportViewModel>
  selectedView: FuxaViewSummary | undefined
}

export interface UsePreviewResult {
  preview: PreviewState | null
  realtime: boolean
  setRealtime: (realtime: boolean) => void
  stale: boolean
  refresh: () => void
}

export function usePreview({ config, models, selectedView }: UsePreviewOptions): UsePreviewResult {
  const [realtime, setRealtime] = useState(true)
  const [snapshot, setSnapshot] = useState<PreviewSnapshot | null>(null)

  const preview = snapshot && selectedView && snapshot.viewId === selectedView.id
    ? snapshot.result
    : null
  const stale = !config || !selectedView
    ? false
    : !snapshot
      || snapshot.config !== config
      || snapshot.models !== models
      || snapshot.viewId !== selectedView.id

  useEffect(() => {
    if (!realtime || !config || !selectedView) return
    const nextConfig = config
    const nextView = selectedView
    const timeout = window.setTimeout(() => {
      setSnapshot(buildSnapshot(nextConfig, nextView, models))
    }, 180)
    return () => window.clearTimeout(timeout)
  }, [config, models, realtime, selectedView])

  function refresh() {
    if (!config || !selectedView) return
    setSnapshot(buildSnapshot(config, selectedView, models))
  }

  return { preview, realtime, setRealtime, stale, refresh }
}
