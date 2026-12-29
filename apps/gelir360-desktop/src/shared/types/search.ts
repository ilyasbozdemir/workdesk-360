export type SearchEntityType = 'firma' | 'malzeme' | 'personel' | 'dosya'

export interface SearchRequestDto {
  entity: SearchEntityType
  query: string
  limit?: number
  offset?: number
  activeOnly?: boolean
}

export interface SearchResultItemDto {
  id: number
  entity: SearchEntityType
  title: string
  subtitle?: string | null
  code?: string | null
  extra?: Record<string, string | number | null>
}

export interface SearchResponseDto {
  success: boolean
  entity: SearchEntityType
  query: string
  total: number
  items: SearchResultItemDto[]
  error?: string
}
