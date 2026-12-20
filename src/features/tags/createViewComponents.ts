import type { FuxaConfig } from '../../domain/config/types'
import type { ExportViewModel } from '../../domain/config/prepareFuxaConfigExport'
import { getErrorMessage } from '../../domain/shared/getErrorMessage'
import type { IconLibraryEntry } from '../../domain/icons/iconLibrary'
import { isRecord } from '../../domain/shared/isRecord'
import { generateId, type RandomValuesProvider } from '../../domain/ids'
import { parseSvg } from '../../domain/svg/parseSvg'
import type { SvgParserConstructor } from '../../domain/svg/parseSvg'
import type { IndexedTag } from '../../domain/tags/index'
import { buildTagIndex, isBooleanTag, isCoilTag } from '../../domain/tags/index'
import { updateComponentGraphic } from '../icons/componentGraphics'

export function collectUsedIds(
  config: FuxaConfig,
  models: ReadonlyMap<string, ExportViewModel>,
  Parser: SvgParserConstructor,
  errorContext = '無法安全加入 Tag 元件',
): Set<string> {
  const usedIds = new Set(buildTagIndex(config).keys())
  for (const view of config.hmi.views) {
    if (!isRecord(view)) continue
    if (typeof view.id === 'string') usedIds.add(view.id)
    if (isRecord(view.items)) {
      for (const id of Object.keys(view.items)) usedIds.add(id)
    }
    if (typeof view.svgcontent !== 'string' || !view.svgcontent.trim()) continue

    try {
      const doc = parseSvg(view.svgcontent, Parser)
      for (const element of Array.from(doc.getElementsByTagName('*'))) {
        const id = element.getAttribute('id')
        if (id) usedIds.add(id)
      }
    } catch (error) {
      const detail = getErrorMessage(error)
      const name = typeof view.name === 'string' && view.name ? view.name : view.id
      throw new Error(`${errorContext}：View「${name}」的 SVG ID 無法檢查（${detail}）`, {
        cause: error,
      })
    }
  }

  for (const model of models.values()) {
    for (const component of [...model.components, ...(model.originalComponents ?? [])]) {
      if (component.shapeId) usedIds.add(component.shapeId)
      if (component.labelId) usedIds.add(component.labelId)
      if (component.alarmShapeId) usedIds.add(component.alarmShapeId)
      for (const binding of component.multiStateBindings ?? []) {
        if (binding.shapeId) usedIds.add(binding.shapeId)
      }
      for (const id of component.shapeInnerIds ?? []) {
        if (id) usedIds.add(id)
      }
    }
  }
  return usedIds
}

export interface CreateViewComponentsRuntime {
  Parser: SvgParserConstructor
  crypto: RandomValuesProvider
}

export function createViewComponents(
  config: FuxaConfig,
  model: ExportViewModel,
  models: ReadonlyMap<string, ExportViewModel>,
  tags: readonly IndexedTag[],
  runtime: CreateViewComponentsRuntime,
  graphic = 'rect',
  icons: readonly IconLibraryEntry[] = [],
  switchTagIds: ReadonlySet<string> = new Set(),
  providedUsedIds?: Set<string>,
): ExportViewModel {
  const tagsById = new Map(tags.map((tag) => [tag.id, tag]))
  for (const tagId of switchTagIds) {
    const tag = tagsById.get(tagId)
    if (!tag || !isCoilTag(tag) || !isBooleanTag(tag)) {
      throw new Error(`Tag「${tagId}」不是 Boolean Coil，無法建立 Switch。`)
    }
  }
  const usedIds = providedUsedIds ?? collectUsedIds(config, models, runtime.Parser)
  const baseSeq = model.components.reduce(
    (maximum, component) => Math.max(maximum, Number(component.seq) || 0),
    0,
  )
  const components = tags.map((tag, index): ExportViewModel['components'][number] => ({
    key: `new-${generateId('component', usedIds, runtime.crypto)}`,
    seq: baseSeq + index + 1,
    tagId: tag.id,
    label: tag.name,
    template: switchTagIds.has(tag.id) ? 'switch' : 'rect',
    palette: 'normal',
    shapeId: generateId('SHE', usedIds, runtime.crypto),
    labelId: generateId('svg', usedIds, runtime.crypto),
    shapeInnerIds: [generateId('SHE', usedIds, runtime.crypto)],
    managed: true,
  })).map((component) => component.template === 'switch' || graphic === 'rect'
    ? component
    : updateComponentGraphic(
      component,
      graphic,
      icons,
      () => generateId('SHE', usedIds, runtime.crypto),
    ))
  return { ...model, components: [...model.components, ...components] }
}
