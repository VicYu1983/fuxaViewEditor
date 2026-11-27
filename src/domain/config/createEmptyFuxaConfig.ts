import { DEFAULT_VIEW_HEIGHT, DEFAULT_VIEW_WIDTH } from '../views/viewSize'
import { DEFAULT_CUSTOM_STYLES } from './defaultCustomStyles'
import type { FuxaConfig } from './types'

function createInitialSvg(width: number, height: number): string {
  return `<svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg" xmlns:svg="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">\n <g>\n  <title>Layer 1</title>\n </g>\n</svg>`
}

export function createEmptyFuxaConfig(): FuxaConfig {
  return {
    devices: {
      '0': {
        id: '0',
        name: 'FUXA',
        enabled: true,
        property: { delay: 10 },
        type: 'FuxaServer',
        polling: 1000,
        tags: {},
      },
    },
    hmi: {
      views: [{
        id: 'v_6613124991-7b98',
        name: 'MainView',
        profile: {
          width: DEFAULT_VIEW_WIDTH,
          height: DEFAULT_VIEW_HEIGHT,
          bkcolor: '#ffffffff',
          margin: 10,
          align: 'topCenter',
          gridType: 'fixed',
          viewRenderDelay: 0,
        },
        items: {},
        variables: {},
        svgcontent: createInitialSvg(DEFAULT_VIEW_WIDTH, DEFAULT_VIEW_HEIGHT),
        type: 'svg',
      }],
      layout: {
        autoresize: false,
        start: 'v_6613124991-7b98',
        navigation: {
          mode: 'over',
          type: 'block',
          bkcolor: '#F4F5F7',
          fgcolor: '#1D1D1D',
          logo: false,
        },
        header: {
          bkcolor: '#ffffff',
          fgcolor: '#000000',
          height: 46,
          buttonHeight: 36,
          fontSize: 13,
          itemsAnchor: 'left',
        },
        showdev: true,
        inputdialog: 'false',
        hidenavigation: false,
        theme: '',
        loginonstart: false,
        loginoverlaycolor: 'none',
        show_connection_error: true,
        customStyles: DEFAULT_CUSTOM_STYLES,
      },
    },
    ar: { enabled: false, markers: [] },
    version: '1.01',
    charts: [],
    graphs: [],
    languages: { options: [] },
    plugin: [],
    clientAccess: { scriptSystemFunctions: [] },
    server: {
      id: '0',
      name: 'FUXA',
      enabled: true,
      property: { delay: 10 },
      type: 'FuxaServer',
      polling: 1000,
    },
  }
}
