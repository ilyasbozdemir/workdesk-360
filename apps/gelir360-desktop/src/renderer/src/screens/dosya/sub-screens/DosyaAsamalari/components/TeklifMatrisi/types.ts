export interface BiddingFirm {
  id: number
  firma_id?: number
  unvan: string
  teklif_toplami?: number
  para_birimi?: string
}

export interface BiddingKalem {
  id: number
  sira_no?: number | null
  kalem_adi: string
  miktar: number
  birim: string
}

export interface TeklifMatrisiProps {
  invitedFirms: BiddingFirm[]
  items: BiddingKalem[]
  bids: Record<string, number>
  getEstimatedCostTotal: () => number
  getLowestBidInfo: (kalemId: number) => { price: number; firmaId: number | null }
  getAverageBid: (kalemId: number) => number
  handlePriceChange: (kalemId: number, firmaId: number, val: string) => Promise<void>
  onClearBids?: (teminFirmaId?: number) => Promise<void>
  hesaplamaEsasi?: string
  onSetHesaplamaEsasi?: (val: string) => void
  handleSaveToDosya?: (docType?: 'maliyet' | 'tutanak' | 'save_only') => void
  showSaveButton?: boolean
}

export interface TableViewProps {
  invitedFirms: BiddingFirm[]
  items: BiddingKalem[]
  bids: Record<string, number>
  getEstimatedCostTotal: () => number
  getLowestBidInfo: (kalemId: number) => { price: number; firmaId: number | null }
  getAverageBid: (kalemId: number) => number
  handlePriceChange: (kalemId: number, firmaId: number, val: string) => Promise<void>
  onClearBids?: (teminFirmaId?: number) => Promise<void>
  hesaplamaEsasi?: string
}

export interface FirmBasedEntryViewProps {
  invitedFirms: BiddingFirm[]
  items: BiddingKalem[]
  bids: Record<string, number>
  selectedFirmId: number
  setSelectedFirmId: (id: number) => void
  getLowestBidInfo: (kalemId: number) => { price: number; firmaId: number | null }
  handlePriceChange: (kalemId: number, firmaId: number, val: string) => Promise<void>
}

export interface BidPriceInputProps {
  initialValue: number
  onChange: (val: string) => void
  isLowest: boolean
  isExcelStyle?: boolean
  title?: string
  onKeyDown?: (e: React.KeyboardEvent<HTMLInputElement>) => void
  onFocus?: (e: React.FocusEvent<HTMLInputElement>) => void
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void
  inputRef?: React.Ref<HTMLInputElement>
  'data-item-index'?: number
  'data-firm-index'?: number
}
