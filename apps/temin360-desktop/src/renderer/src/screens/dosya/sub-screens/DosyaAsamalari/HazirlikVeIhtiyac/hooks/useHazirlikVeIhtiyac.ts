import { useMemo } from 'react'
import {
  isDagitimTemplate,
  matchesStageCategory,
  resolveProcurementKind
} from '@temin360/direct-procurement-core'
import { useDosyaAsamasiSablons } from '../../useDosyaAsamasiSablons'
import { useMalzemeListesi } from '../../../components/MalzemeListesi/useMalzemeListesi'

export function useHazirlikVeIhtiyac() {
  const {
    activeDosyaId,
    activeStarredDocs,
    sablons,
    ciktiLoading,
    previewModalOpen,
    setPreviewModalOpen,
    previewData,
    handleOpenPreviewForSablon,
    quickPrint,
    quickExport,
    quickOpenExternal,
    isSablonDisabled,
    activeDosya
  } = useDosyaAsamasiSablons()

  const malzemeState = useMalzemeListesi(activeDosyaId, activeDosya)

  const procurementKind = useMemo(() => resolveProcurementKind(activeDosya), [activeDosya])

  const stageSablons = useMemo(
    () =>
      sablons
        .filter((s) => matchesStageCategory(s, 1))
        .sort((a, b) => a.ad.localeCompare(b.ad, 'tr')),
    [sablons]
  )

  const dagitimSablons = useMemo(
    () =>
      sablons
        .filter((s) => isDagitimTemplate(s.dosya_adi))
        .sort((a, b) => a.ad.localeCompare(b.ad, 'tr')),
    [sablons]
  )

  return {
    activeDosyaId,
    activeDosya,
    activeStarredDocs,
    sablons,
    stageSablons,
    dagitimSablons,
    ciktiLoading,
    previewModalOpen,
    setPreviewModalOpen,
    previewData,
    handleOpenPreviewForSablon,
    quickPrint,
    quickExport,
    quickOpenExternal,
    isSablonDisabled,
    malzemeState,
    ...procurementKind
  }
}
