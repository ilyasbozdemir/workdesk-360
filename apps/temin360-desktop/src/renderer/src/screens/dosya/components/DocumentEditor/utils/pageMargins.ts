export interface EditorPageMargins {
  top: number
  right: number
  bottom: number
  left: number
}

export type EditorMarginPresetId = 'resmi' | 'klasik' | 'hbs' | 'dar' | 'custom'

export interface EditorMarginPreset {
  id: Exclude<EditorMarginPresetId, 'custom'>
  label: string
  description: string
  margins: EditorPageMargins
}

export const MIN_MARGIN_MM = 5
export const MAX_MARGIN_MM = 40

/** Resmî Yazışma Yönetmeliği m.8 standart sayfa kenar boşluğu (1,5 cm = 15 mm). */
export const OFFICIAL_PAGE_MARGINS: EditorPageMargins = {
  top: 15,
  right: 15,
  bottom: 15,
  left: 15
}

export const EDITOR_MARGIN_PRESETS: readonly EditorMarginPreset[] = [
  {
    id: 'resmi',
    label: 'Resmî (15 mm)',
    description: 'Resmî Yazışma Yönetmeliği m.8 (1,5 cm)',
    margins: { top: 15, right: 15, bottom: 15, left: 15 }
  },
  {
    id: 'klasik',
    label: 'Klasik (25/15)',
    description: 'Üst/Sol 25 mm, Sağ/Alt 15 mm (cilt paylı)',
    margins: { top: 25, right: 15, bottom: 15, left: 25 }
  },
  {
    id: 'hbs',
    label: 'HBS (20/18)',
    description: 'HBS şablon düzeni (20/18 mm)',
    margins: { top: 20, right: 18, bottom: 20, left: 18 }
  },
  {
    id: 'dar',
    label: 'Dar (10 mm)',
    description: 'Geniş tablolar için 1,0 cm',
    margins: { top: 10, right: 10, bottom: 10, left: 10 }
  }
]

export function clampMarginMm(value: number): number {
  if (!Number.isFinite(value)) return OFFICIAL_PAGE_MARGINS.top
  return Math.round(Math.max(MIN_MARGIN_MM, Math.min(MAX_MARGIN_MM, value)))
}

export function detectMarginPreset(margins: EditorPageMargins): EditorMarginPresetId {
  for (const preset of EDITOR_MARGIN_PRESETS) {
    const m = preset.margins
    if (
      margins.top === m.top &&
      margins.right === m.right &&
      margins.bottom === m.bottom &&
      margins.left === m.left
    ) {
      return preset.id
    }
  }
  return 'custom'
}

export function formatMarginsBadge(margins: EditorPageMargins): string {
  const { top, right, bottom, left } = margins
  if (top === right && right === bottom && bottom === left) {
    return `${top} mm`
  }
  return `${top}/${right}/${bottom}/${left} mm`
}

export function applyMarginsToPreviewHtml(html: string, margins: EditorPageMargins): string {
  const top = clampMarginMm(margins.top)
  const right = clampMarginMm(margins.right)
  const bottom = clampMarginMm(margins.bottom)
  const left = clampMarginMm(margins.left)

  const styleTag = `<style data-editor-margins="true">
@page { size: A4 portrait; margin: ${top}mm ${right}mm ${bottom}mm ${left}mm; }
.kagit, .a4-page { padding: ${top}mm ${right}mm ${bottom}mm ${left}mm !important; }
@media print {
  .kagit, .a4-page { padding: 0 !important; }
}
</style>`

  if (/<\/head>/i.test(html)) {
    return html.replace(/<\/head>/i, `${styleTag}\n</head>`)
  }
  return `${styleTag}\n${html}`
}
