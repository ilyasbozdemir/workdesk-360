import { useCallback, useEffect, useState } from 'react'
import { denetleButceYuzdeOnSiniri } from '../../../utils/ihale'
import { useWorkspaceStore } from '../../../store/workspaceStore'
import { fetchBudgetCeilingSummary } from '../utils/araclarIpc'

export type ButceTavaniMode = 'auto' | 'manual'

export function parseOdenekTutari(raw?: string | null): number {
  if (!raw) return 0
  const parsed = parseFloat(String(raw).replace(/[^0-9.-]+/g, ''))
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0
}

export function useButceTavani() {
  const { activeDosyaId } = useWorkspaceStore()

  const [mode, setMode] = useState<ButceTavaniMode>('auto')
  const [butceYillik, setButceYillik] = useState<number>(50000000)
  const [butceOncekiHarcama, setButceOncekiHarcama] = useState<number>(4200000)
  const [butceBuAlim, setButceBuAlim] = useState<number>(650000)
  const [dosyaSayisi, setDosyaSayisi] = useState<number>(0)
  const [seciliDosyaAdi, setSeciliDosyaAdi] = useState<string>('')
  const [isLoading, setIsLoading] = useState<boolean>(false)

  const loadFromWorkspaceDb = useCallback(async (): Promise<void> => {
    setIsLoading(true)
    try {
      const files = await fetchBudgetCeilingSummary()

      if (files.length > 0) {
        setDosyaSayisi(files.length)

        const currentFile = files.find((f) => f.id === activeDosyaId) || files[0]
        if (currentFile) {
          setSeciliDosyaAdi(currentFile.ad || currentFile.dosya_no || `Dosya #${currentFile.id}`)
          if (currentFile.toplam_tutar > 0) {
            setButceBuAlim(currentFile.toplam_tutar)
          }
          const odenekNum = parseOdenekTutari(currentFile.kullanilabilir_odenek)
          if (odenekNum > 0) {
            setButceYillik(odenekNum)
          }
        }

        const otherFilesTotal = files
          .filter((f) => (currentFile ? f.id !== currentFile.id : true))
          .reduce((sum, f) => sum + (f.toplam_tutar || 0), 0)

        if (otherFilesTotal > 0) {
          setButceOncekiHarcama(otherFilesTotal)
        }
      } else {
        setDosyaSayisi(0)
        setSeciliDosyaAdi('')
      }
    } catch (e) {
      console.warn('[ButceTavaniTab] Error loading workspace data:', e)
    } finally {
      setIsLoading(false)
    }
  }, [activeDosyaId])

  useEffect(() => {
    void loadFromWorkspaceDb()
  }, [loadFromWorkspaceDb])

  const butceSonuc = denetleButceYuzdeOnSiniri({
    yillikToplamOdenek: butceYillik,
    oncekiHarcananToplam22d: butceOncekiHarcama,
    buAlimTutari: butceBuAlim
  })

  const kullanilanYuzde = butceYillik > 0 ? (butceSonuc.yeniToplamHarcama / butceYillik) * 100 : 0
  const tavanYuzde = 10 // KİK Md. 62/ı %10 Sınırı

  return {
    mode,
    setMode,
    butceYillik,
    setButceYillik,
    butceOncekiHarcama,
    setButceOncekiHarcama,
    butceBuAlim,
    setButceBuAlim,
    dosyaSayisi,
    seciliDosyaAdi,
    isLoading,
    loadFromWorkspaceDb,
    butceSonuc,
    kullanilanYuzde,
    tavanYuzde
  }
}
