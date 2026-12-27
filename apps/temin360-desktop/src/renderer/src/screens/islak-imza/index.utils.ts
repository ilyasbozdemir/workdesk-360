export * from './types'
export { INITIAL_BELGE_BILGILERI, INITIAL_IMZACILAR, INITIAL_SUREC_ASAMALARI } from './mock-data'

export type IslakImzaTab = 'editor' | 'takip'

export function formatAsamaTimestamp(date: Date = new Date()): string {
  return date.toISOString().slice(0, 16).replace('T', ' ')
}
