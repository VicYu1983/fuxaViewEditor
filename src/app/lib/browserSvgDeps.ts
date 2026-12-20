import type { ViewPreviewRuntime } from '../../features/preview/prepareViewPreview'
import type { CreateViewComponentsRuntime } from '../../features/tags/createViewComponents'

export function createBrowserSvgParserDeps(): CreateViewComponentsRuntime {
  return {
    Parser: DOMParser,
    crypto: window.crypto,
  }
}

export function createBrowserSvgDeps(): ViewPreviewRuntime {
  return {
    ...createBrowserSvgParserDeps(),
    serialize: (doc) => new XMLSerializer().serializeToString(doc),
  }
}
