export type PlaceholderType = 'metin' | 'sayi' | 'para' | 'tarih' | 'secim' | 'cok_satirli' | 'liste'

export interface SubFieldDefinition {
  anahtar: string
  etiket: string
  tip: Exclude<PlaceholderType, 'liste'>
  varsayilan?: string | number
  secenekler?: string[]
}

export type PlaceholderScope = 'genel' | 'grup' | 'belge'

export interface PlaceholderDefinition {
  id?: string
  anahtar: string
  etiket: string
  tip: PlaceholderType
  varsayilan?: unknown
  secenekler?: string[]
  altAlanlar?: SubFieldDefinition[]
  kapsam: PlaceholderScope
  kapsamId?: string | number | null
  kaynak?: string | 'elle'
  zorunlu?: boolean
  sira?: number
  aciklama?: string
}

export type ConditionOperator = 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'dolu' | 'bos' | 'icerir'

export interface ConditionRule {
  ad: string
  kaynak: string
  op: ConditionOperator
  deger?: unknown
}

export type LogicalConnector = 'VE' | 'VEYA'

export interface ConditionGroup {
  ad: string
  baglac: LogicalConnector
  kurallar: ConditionRule[]
}

export type ConditionDefinition = ConditionRule | ConditionGroup

export type RenderContext = Record<string, unknown>

export type HtmlSanitizer = (html: string) => string
export type TemplateRenderer = (template: string, context: RenderContext) => string
