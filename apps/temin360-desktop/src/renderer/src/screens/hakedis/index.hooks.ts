import { useState, useEffect, useMemo, useCallback } from 'react'
import { useWorkspaceStore } from '../../store/workspaceStore'
import { useWorkspaceContextStore } from '../../store/workspaceContextStore'
import {
  HakedisBilgileri,
  HakedisKalem,
  FiyatFarkiParametreleri,
  KesintiParametreleri,
  HakedisTabType,
  createInitialHakedisBilgileri,
  INITIAL_HAKEDIS_KALEMLER,
  INITIAL_FIYAT_FARKI,
  INITIAL_KESINTILER,
  calculateMetrajTotals,
  calculateFiyatFarki,
  calculateKesintilerVeNet,
  fetchHakedisDosyaData,
  fetchHakedisDosyaKalemleri
} from './index.utils'

export function useHakedisScreen() {
  const { activeDosyaId } = useWorkspaceStore()
  const { setActiveWorkspace, setActiveFinanceTab } = useWorkspaceContextStore()

  const [activeTab, setActiveTab] = useState<HakedisTabType>('ozet')
  const [bilgiler, setBilgiler] = useState<HakedisBilgileri>(() =>
    createInitialHakedisBilgileri(activeDosyaId)
  )
  const [kalemler, setKalemler] = useState<HakedisKalem[]>(INITIAL_HAKEDIS_KALEMLER)
  const [fiyatFarki, setFiyatFarki] = useState<FiyatFarkiParametreleri>(INITIAL_FIYAT_FARKI)
  const [kesintiler, setKesintiler] = useState<KesintiParametreleri>(INITIAL_KESINTILER)

  useEffect(() => {
    if (!activeDosyaId) return
    let cancelled = false

    const load = async () => {
      try {
        const patch = await fetchHakedisDosyaData(activeDosyaId)
        if (!cancelled && patch) {
          setBilgiler((prev) => ({
            ...prev,
            dosyaId: patch.dosyaId ?? prev.dosyaId,
            dosyaNo: patch.dosyaNo ?? prev.dosyaNo,
            isAdi: patch.isAdi ?? prev.isAdi,
            yukleniciFirma: patch.yukleniciFirma ?? prev.yukleniciFirma,
            sozlesmeBedeli: patch.sozlesmeBedeli ?? prev.sozlesmeBedeli
          }))
        }
      } catch (err) {
        console.warn('[HakedisScreen] SQLite veri okuma hatası:', err)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [activeDosyaId])

  const handleLoadFromActiveDosya = useCallback(async () => {
    if (!activeDosyaId) return
    try {
      const mapped = await fetchHakedisDosyaKalemleri(activeDosyaId)
      if (mapped) {
        setKalemler(mapped)
      }
    } catch (err) {
      console.warn('[HakedisScreen] Kalemleri çekme hatası:', err)
    }
  }, [activeDosyaId])

  const metrajResult = useMemo(() => calculateMetrajTotals(kalemler), [kalemler])
  const buHakedisImalatTutari = metrajResult.buHakedisImalatTutari

  const fiyatFarkiResult = useMemo(
    () => calculateFiyatFarki(buHakedisImalatTutari, fiyatFarki),
    [buHakedisImalatTutari, fiyatFarki]
  )
  const hesaplananFiyatFarki = fiyatFarkiResult.fiyatFarkiTutari
  const brutHakedisTutari = buHakedisImalatTutari + hesaplananFiyatFarki

  const kesintiResult = useMemo(
    () => calculateKesintilerVeNet(brutHakedisTutari, kesintiler),
    [brutHakedisTutari, kesintiler]
  )

  const handleUpdateBilgiler = useCallback((patch: Partial<HakedisBilgileri>) => {
    setBilgiler((prev) => ({ ...prev, ...patch }))
  }, [])

  const handleUpdateKalem = useCallback((id: string, patch: Partial<HakedisKalem>) => {
    setKalemler((prev) => prev.map((k) => (k.id === id ? { ...k, ...patch } : k)))
  }, [])

  const handleAddKalem = useCallback((kalem: HakedisKalem) => {
    setKalemler((prev) => [...prev, kalem])
  }, [])

  const handleRemoveKalem = useCallback((id: string) => {
    setKalemler((prev) => prev.filter((k) => k.id !== id))
  }, [])

  const handleUpdateFiyatFarki = useCallback((patch: Partial<FiyatFarkiParametreleri>) => {
    setFiyatFarki((prev) => ({ ...prev, ...patch }))
  }, [])

  const handleUpdateKesintiler = useCallback((patch: Partial<KesintiParametreleri>) => {
    setKesintiler((prev) => ({ ...prev, ...patch }))
  }, [])

  const handleAktarToOeb = useCallback(() => {
    setActiveWorkspace('finance')
    setActiveFinanceTab('oeb-drafts')
  }, [setActiveWorkspace, setActiveFinanceTab])

  const handlePrintA4 = useCallback(() => {
    window.print()
  }, [])

  return {
    activeDosyaId,
    activeTab,
    setActiveTab,
    bilgiler,
    kalemler,
    fiyatFarki,
    kesintiler,
    buHakedisImalatTutari,
    hesaplananFiyatFarki,
    brutHakedisTutari,
    kesintiResult,
    handleUpdateBilgiler,
    handleUpdateKalem,
    handleAddKalem,
    handleRemoveKalem,
    handleUpdateFiyatFarki,
    handleUpdateKesintiler,
    handleLoadFromActiveDosya,
    handleAktarToOeb,
    handlePrintA4
  }
}
