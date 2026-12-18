import { Personel } from '../../types'
import { DocumentSource } from '../../types'

export interface UseDocumentPreviewDataParams {
  isOpen: boolean
  documentId?: string | null
  persistentDocumentId?: string | null
  scopeType?: 'general' | 'firm' | 'custom'
  scopeId?: string | number | null
  scopeKey?: string | null
  allowDuplicateCopy?: boolean
  copyId?: string | null
  activeTabId?: string | null
  dosyaId?: number | null
  source?: DocumentSource
  initialTemplateId?: string
  invitedFirms?: any[]
  selectedFirma?: Record<string, unknown> | null
  initialData?: Record<string, unknown> | null
}

export interface LoadPreviewDataParams {
  activeDosyaId: number
  resolvedId: string
  selectedDocId: string
  propInvitedFirms?: any[]
  showLogoLeft?: boolean
  showLogoRight?: boolean
  logoLeft?: string | null
  logoRight?: string | null
  institutionLogo?: string | null
  subInstitutionType?: string
  customSubInstitutionLabel?: string
  customSubInstitutionKurumumuz?: string
  customSubInstitutionKurumu?: string
  customSubInstitutionKurumlari?: string
}

export interface LoadPreviewDataResult {
  finalData: Record<string, any>
  personelListesi: Personel[]
  firmaListesi: any[]
  birimListesi?: any[]
  dosyaRecord: any
  activeLogoLeft: boolean
  activeLogoRight: boolean
  activeOrientation: 'portrait' | 'landscape'
  initialSnapshotJson: string
}
