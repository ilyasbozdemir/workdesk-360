import React from 'react'
import {
  Files,
  History,
  LayoutDashboard,
  Printer,
  Receipt,
  Send,
  SlidersHorizontal
} from 'lucide-react'
import type { DenetimRaporData } from './components/DenetimRaporOzetSection'

export type DenetimTabId =
  | 'genel'
  | 'belgeler'
  | 'profiller'
  | 'dagitim'
  | 'faturalar'
  | 'yazdirma'
  | 'gecmis'

export const VALID_DENETIM_TABS: readonly DenetimTabId[] = [
  'genel',
  'belgeler',
  'profiller',
  'dagitim',
  'faturalar',
  'yazdirma',
  'gecmis'
]

export const DENETIM_TABS: Array<{
  id: DenetimTabId
  label: string
  icon: React.ElementType
}> = [
  { id: 'genel', label: '1. Genel Bakış', icon: LayoutDashboard },
  { id: 'belgeler', label: '2. Merkezi Belgeler', icon: Files },
  { id: 'profiller', label: '3. Çıktı Profilleri', icon: SlidersHorizontal },
  { id: 'dagitim', label: '4. Dağıtım Merkezi', icon: Send },
  { id: 'faturalar', label: '5. Gelen Faturalar', icon: Receipt },
  { id: 'yazdirma', label: '6. Yazdırma Merkezi', icon: Printer },
  { id: 'gecmis', label: '7. Geçmiş', icon: History }
]

export function readInitialDenetimTab(activeTabPath: string): DenetimTabId {
  const sources = [
    activeTabPath.split('?')[1] || '',
    typeof window !== 'undefined' ? window.location.hash.split('?')[1] || '' : '',
    typeof window !== 'undefined' ? window.location.search.replace(/^\?/, '') : ''
  ]
  for (const query of sources) {
    if (!query) continue
    const raw = new URLSearchParams(query).get('tab')
    if (raw && (VALID_DENETIM_TABS as readonly string[]).includes(raw)) {
      return raw as DenetimTabId
    }
  }
  return 'genel'
}

export const EMPTY_DENETIM_AUDIT_REPORT: DenetimRaporData = {
  recurringBidders: [],
  typeBreakdown: [],
  lowCompetitionDossiers: [],
  totalMissingYasaklilikCount: 0,
  totalZeroSnapshotDossiers: 0
}
