import type { FuxaConfig } from './types'
import { isRecord } from '../shared/isRecord'

export const DEFAULT_CUSTOM_STYLES = `/* 標題 */
[data-name="site_name"]{
  font: 700 48px/1 system-ui, sans-serif;
  letter-spacing: 2px;
  fill: rgba(125, 211, 252, 0);
  stroke: #7dd3fc;
  stroke-width: 1;
  stroke-dasharray: 220;
  stroke-dashoffset: 220;
  opacity: 0;
  animation: svg-write-loop-run 5s ease-in-out infinite;
}
@keyframes svg-write-loop-run {
  0% { stroke-dashoffset: 220; fill: rgba(125, 211, 252, 0); opacity: 0; }
  6% { opacity: 1; }
  38% { stroke-dashoffset: 0; fill: rgba(125, 211, 252, 0); }
  52% { fill: rgba(125, 211, 252, 0.95); opacity: 1; }
  80% { stroke-dashoffset: 0; fill: rgba(125, 211, 252, 0.95); opacity: 1; }
  92% { opacity: 0; }
  100% { stroke-dashoffset: 220; fill: rgba(125, 211, 252, 0); opacity: 0; }
}

/* 背景 */
#container {
  overflow: hidden;
  background-color: #0b1420;
  background-image:
    radial-gradient(ellipse 80% 60% at 50% 0%, rgba(56, 189, 248, 0.10), transparent 60%),
    linear-gradient(rgba(56, 189, 248, 0.055) 1px, transparent 1px),
    linear-gradient(90deg, rgba(56, 189, 248, 0.055) 1px, transparent 1px);
  background-size: auto, 28px 28px, 28px 28px;
}
#container::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  top: 0;
  height: 40%;
  background: linear-gradient(
    180deg,
    transparent,
    rgba(56, 189, 248, 0.06) 42%,
    rgba(125, 211, 252, 0.13) 50%,
    rgba(56, 189, 248, 0.06) 58%,
    transparent
  );
  pointer-events: none;
  animation: monitor-scan 9s linear infinite;
}
#container::after {
  content: '';
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle 180px at 12% 85%, rgba(34, 211, 238, 0.08), transparent 70%),
    radial-gradient(circle 220px at 88% 12%, rgba(56, 189, 248, 0.07), transparent 70%);
  pointer-events: none;
  animation: monitor-breathe 6.5s ease-in-out infinite alternate;
}
@keyframes monitor-scan {
  from { transform: translateY(-110%); }
  to { transform: translateY(350%); }
}
@keyframes monitor-breathe {
  from { opacity: 0.55; }
  to { opacity: 1; }
}`

function getLayout(config: FuxaConfig): Record<string, unknown> | undefined {
  const layout = config.hmi.layout
  return isRecord(layout) ? layout : undefined
}

export function hasCustomStyles(config: FuxaConfig): boolean {
  const customStyles = getLayout(config)?.customStyles
  return typeof customStyles === 'string' && customStyles.trim() !== ''
}

/** 自訂樣式為空時寫入預設 CSS 並回傳 true；已有內容時不動並回傳 false。 */
export function seedDefaultCustomStylesIfEmpty(config: FuxaConfig): boolean {
  const layout = getLayout(config)
  if (!layout || hasCustomStyles(config)) return false
  layout.customStyles = DEFAULT_CUSTOM_STYLES
  return true
}
