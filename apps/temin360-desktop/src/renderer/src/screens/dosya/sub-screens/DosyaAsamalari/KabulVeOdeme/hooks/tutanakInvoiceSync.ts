import type { FaturaKayit } from '@renderer/screens/bkmybs-mali-yonetim/components/tabs/DosyalarVeFaturalariTab'
import { calculateInvoiceFinancials } from '@renderer/screens/bkmybs-mali-yonetim/utils/invoiceFinancials'
import type { KabulTutanakItem } from '../components/types'
import { computeKabulTutanakOzet } from '../components/tutanaklar/kabulTutanakHesaplama'

export type ParsePrefsResult =
  | { ok: true; data: Record<string, any> }
  | { ok: false; error: string }

export function normalizeInvoiceNo(value?: string | null): string {
  return (value ?? '').trim().toLowerCase()
}

/**
 * `SELECT sablon_tercihleri FROM DATA_TeminDosyasi WHERE id = ?` sonucunu
 * güvenli şekilde parse eder. Hata durumunda yazma işleminin mevcut veriyi
 * ezmemesi için `ok: false` döndürür.
 */
export function parseSablonTercihleri(fileRes: any): ParsePrefsResult {
  if (!fileRes || !fileRes.success) {
    return {
      ok: false,
      error: fileRes?.error || 'Dosya tercihleri veritabanından okunamadı.'
    }
  }

  const raw = fileRes.data?.[0]?.sablon_tercihleri
  if (raw === null || raw === undefined || raw === '') {
    return { ok: true, data: {} }
  }

  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return {
          ok: false,
          error: 'sablon_tercihleri geçerli bir JSON nesnesi değil.'
        }
      }
      return { ok: true, data: { ...parsed } }
    } catch (err) {
      return {
        ok: false,
        error: `sablon_tercihleri JSON ayrıştırma hatası: ${err instanceof Error ? err.message : String(err)}`
      }
    }
  }

  if (typeof raw === 'object' && !Array.isArray(raw)) {
    return { ok: true, data: { ...raw } }
  }

  return {
    ok: false,
    error: 'sablon_tercihleri beklenmeyen bir veri tipinde.'
  }
}

export function resolveTopLevelFaturaSummary(faturalar: FaturaKayit[]): {
  faturaNo: string
  faturaTarihi: string
} {
  const first = faturalar.find((f) => normalizeInvoiceNo(f.faturaNo).length > 0)
  if (!first) {
    return { faturaNo: '', faturaTarihi: '' }
  }
  return {
    faturaNo: first.faturaNo.trim(),
    faturaTarihi: first.faturaTarihi || ''
  }
}

function isInvoiceReferencedByAny(
  invoice: FaturaKayit,
  tutanaklar: KabulTutanakItem[]
): boolean {
  const invId = invoice.id !== undefined && invoice.id !== null ? String(invoice.id) : ''
  const invNormNo = normalizeInvoiceNo(invoice.faturaNo)

  return tutanaklar.some((t) => {
    if (invId && t.faturaId !== undefined && t.faturaId !== null && String(t.faturaId) === invId) {
      return true
    }
    const tutNormNo = normalizeInvoiceNo(t.faturaNo)
    return Boolean(invNormNo && tutNormNo && tutNormNo === invNormNo)
  })
}

function isTutanakOwnedInvoice(invoice: FaturaKayit, ownerTutanakIds?: Set<string>): boolean {
  if (invoice.kaynak === 'kabul_tutanagi') return true
  if (ownerTutanakIds && invoice.tutanakId && ownerTutanakIds.has(invoice.tutanakId)) return true
  return false
}

export interface ReconcileSaveTutanakParams {
  existingPrefs: Record<string, any>
  prevTutanaklar: KabulTutanakItem[]
  tutanakItem: KabulTutanakItem
  dosyaKdvDahil: boolean
  now?: () => number
  todayIso?: string
}

export interface ReconcileTutanakResult {
  nextPrefs: Record<string, any>
  nextTutanaklar: KabulTutanakItem[]
  nextFaturalar: FaturaKayit[]
  faturaNo: string
  faturaTarihi: string
}

export function reconcileSaveTutanak({
  existingPrefs,
  prevTutanaklar,
  tutanakItem,
  dosyaKdvDahil,
  now = () => Date.now(),
  todayIso = new Date().toISOString().slice(0, 10)
}: ReconcileSaveTutanakParams): ReconcileTutanakResult {
  const baseTutanaklar = Array.isArray(existingPrefs.kabulTutanaklari)
    ? (existingPrefs.kabulTutanaklari as KabulTutanakItem[])
    : prevTutanaklar

  const prevItem = baseTutanaklar.find((t) => t.id === tutanakItem.id)
  const rawFatNo = (tutanakItem.faturaNo ?? '').trim()
  const normFatNo = normalizeInvoiceNo(rawFatNo)
  const currentFaturalar: FaturaKayit[] = Array.isArray(existingPrefs.faturalar)
    ? [...existingPrefs.faturalar]
    : []

  const otherTutanaklar = baseTutanaklar.filter((t) => t.id !== tutanakItem.id)
  const ownerSet = new Set<string>([tutanakItem.id])

  let savedTutanak: KabulTutanakItem = {
    ...tutanakItem,
    faturaNo: rawFatNo || undefined,
    faturaTarihi: rawFatNo ? tutanakItem.faturaTarihi || undefined : undefined
  }

  let nextFaturalar = [...currentFaturalar]

  // Helper: eski fatura referansını başka tutanak kullanmıyorsa ve kabul_tutanagi kaynaklıysa sil
  const pruneOldInvoiceIfOrphaned = (oldInvoice: FaturaKayit | undefined, keepId?: string) => {
    if (!oldInvoice) return
    const oldId = String(oldInvoice.id)
    if (keepId && oldId === keepId) return
    if (!isTutanakOwnedInvoice(oldInvoice, ownerSet)) return
    if (isInvoiceReferencedByAny(oldInvoice, otherTutanaklar)) return
    nextFaturalar = nextFaturalar.filter((f) => String(f.id) !== oldId)
  }

  const findOldInvoice = (): FaturaKayit | undefined => {
    if (!prevItem) return undefined
    if (prevItem.faturaId !== undefined && prevItem.faturaId !== null) {
      const byId = nextFaturalar.find((f) => String(f.id) === String(prevItem.faturaId))
      if (byId) return byId
    }
    const prevNormNo = normalizeInvoiceNo(prevItem.faturaNo)
    if (prevNormNo) {
      const ownedBySame = nextFaturalar.find(
        (f) => f.tutanakId === prevItem.id && normalizeInvoiceNo(f.faturaNo) === prevNormNo
      )
      if (ownedBySame) return ownedBySame
      return nextFaturalar.find((f) => normalizeInvoiceNo(f.faturaNo) === prevNormNo)
    }
    return undefined
  }

  const oldInvoice = findOldInvoice()

  if (!normFatNo) {
    // Case A: Fatura numarası boşaltıldı -> bağlantıyı temizle, sahipsiz kabul_tutanagi faturasını kaldır
    savedTutanak = {
      ...savedTutanak,
      faturaId: undefined,
      faturaNo: undefined,
      faturaTarihi: undefined
    }
    pruneOldInvoiceIfOrphaned(oldInvoice)
  } else {
    // Case B: Fatura numarası dolu -> finansal tutarları hesapla ve tekil ilişkiyi güncelle
    const hasKalemler = Array.isArray(savedTutanak.kalemler) && savedTutanak.kalemler.length > 0
    const ozet = hasKalemler
      ? computeKabulTutanakOzet(savedTutanak.kalemler || [], dosyaKdvDahil)
      : null
    const brutTutarNum = ozet ? ozet.kdvDahilToplam : Number(savedTutanak.tutar) || 0
    const fallbackFin = calculateInvoiceFinancials(brutTutarNum, 20, 'Yok', false)
    const matrahVal = ozet ? ozet.kdvHaricToplam : fallbackFin.matrah
    const kdvTutariVal = ozet ? ozet.kdvToplam : fallbackFin.kdvTutari
    const damgaVergisiVal = Number((matrahVal * 0.00948).toFixed(2))
    const netOdenecekVal = Number((brutTutarNum - damgaVergisiVal).toFixed(2))

    // Hedef faturayı bul: önce yeni numara eşleşmesi, sonra bu tutanağın sahip olduğu eski fatura
    const byNewNoIdx = nextFaturalar.findIndex((f) => normalizeInvoiceNo(f.faturaNo) === normFatNo)
    const canReuseOldInPlace =
      oldInvoice &&
      isTutanakOwnedInvoice(oldInvoice, ownerSet) &&
      !isInvoiceReferencedByAny(oldInvoice, otherTutanaklar)

    if (byNewNoIdx !== -1) {
      const existingFat = nextFaturalar[byNewNoIdx]
      nextFaturalar[byNewNoIdx] = {
        ...existingFat,
        faturaNo: existingFat.faturaNo || rawFatNo,
        faturaTarihi: savedTutanak.faturaTarihi || existingFat.faturaTarihi,
        firmaTutar: brutTutarNum > 0 ? brutTutarNum : existingFat.firmaTutar,
        matrah: brutTutarNum > 0 ? matrahVal : existingFat.matrah,
        kdvTutari: brutTutarNum > 0 ? kdvTutariVal : existingFat.kdvTutari,
        damgaVergisi: brutTutarNum > 0 ? damgaVergisiVal : existingFat.damgaVergisi,
        kararPulu: 0,
        netOdenecek: brutTutarNum > 0 ? netOdenecekVal : existingFat.netOdenecek,
        tutanakId: existingFat.tutanakId || savedTutanak.id,
        tutanakNo: existingFat.tutanakNo || savedTutanak.tutanakNo
      }
      savedTutanak.faturaId = existingFat.id
      pruneOldInvoiceIfOrphaned(oldInvoice, String(existingFat.id))
    } else if (canReuseOldInPlace && oldInvoice) {
      // Numara değiştirildi ve yeni numara başka faturada yok -> eski fatura kaydını yerinde güncelle
      const oldIdx = nextFaturalar.findIndex((f) => String(f.id) === String(oldInvoice.id))
      if (oldIdx !== -1) {
        nextFaturalar[oldIdx] = {
          ...oldInvoice,
          faturaNo: rawFatNo,
          faturaTarihi: savedTutanak.faturaTarihi || oldInvoice.faturaTarihi,
          firmaTutar: brutTutarNum > 0 ? brutTutarNum : oldInvoice.firmaTutar,
          matrah: brutTutarNum > 0 ? matrahVal : oldInvoice.matrah,
          kdvTutari: brutTutarNum > 0 ? kdvTutariVal : oldInvoice.kdvTutari,
          damgaVergisi: brutTutarNum > 0 ? damgaVergisiVal : oldInvoice.damgaVergisi,
          kararPulu: 0,
          netOdenecek: brutTutarNum > 0 ? netOdenecekVal : oldInvoice.netOdenecek,
          tutanakId: savedTutanak.id,
          tutanakNo: savedTutanak.tutanakNo || oldInvoice.tutanakNo
        }
        savedTutanak.faturaId = oldInvoice.id
      }
    } else {
      const newFat: FaturaKayit = {
        id: `fat-${now()}-${Math.random().toString(36).slice(2, 6)}`,
        faturaNo: rawFatNo,
        faturaTarihi: savedTutanak.faturaTarihi || todayIso,
        firmaTutar: brutTutarNum,
        kdvOrani: 20,
        matrah: matrahVal,
        kdvTutari: kdvTutariVal,
        tevkifatOrani: 'Yok',
        tevkifatTutari: 0,
        damgaVergisi: damgaVergisiVal,
        kararPulu: 0,
        netOdenecek: netOdenecekVal,
        odemeYontemi: 'Hazine / Muhasebat Ödeme Emri',
        durum: 'beklemede',
        aciklama: `${savedTutanak.tutanakNo || 'Kabul Tutanağı'} ile oluşturulan fatura.`,
        kaynak: 'kabul_tutanagi',
        tutanakId: savedTutanak.id,
        tutanakNo: savedTutanak.tutanakNo || undefined
      }
      nextFaturalar.push(newFat)
      savedTutanak.faturaId = newFat.id
      pruneOldInvoiceIfOrphaned(oldInvoice, String(newFat.id))
    }
  }

  const nextTutanaklar = prevItem
    ? baseTutanaklar.map((t) => (t.id === savedTutanak.id ? savedTutanak : t))
    : [...baseTutanaklar, savedTutanak]

  const summary = resolveTopLevelFaturaSummary(nextFaturalar)
  const nextPrefs: Record<string, any> = {
    ...existingPrefs,
    kabulTutanaklari: nextTutanaklar,
    faturalar: nextFaturalar,
    faturaNo: summary.faturaNo || undefined,
    faturaTarihi: summary.faturaTarihi || undefined
  }
  if (!summary.faturaNo) delete nextPrefs.faturaNo
  if (!summary.faturaTarihi) delete nextPrefs.faturaTarihi

  return {
    nextPrefs,
    nextTutanaklar,
    nextFaturalar,
    faturaNo: summary.faturaNo,
    faturaTarihi: summary.faturaTarihi
  }
}

export interface ReconcileDeleteTutanaklarParams {
  existingPrefs: Record<string, any>
  prevTutanaklar: KabulTutanakItem[]
  deleteIds: string[]
}

export function reconcileDeleteTutanaklar({
  existingPrefs,
  prevTutanaklar,
  deleteIds
}: ReconcileDeleteTutanaklarParams): ReconcileTutanakResult {
  const baseTutanaklar = Array.isArray(existingPrefs.kabulTutanaklari)
    ? (existingPrefs.kabulTutanaklari as KabulTutanakItem[])
    : prevTutanaklar

  const idSet = new Set(deleteIds)
  const deletedItems = baseTutanaklar.filter((t) => idSet.has(t.id))
  const remainingTutanaklar = baseTutanaklar.filter((t) => !idSet.has(t.id))

  const deletedFaturaIds = new Set(
    deletedItems
      .filter((t) => t.faturaId !== undefined && t.faturaId !== null)
      .map((t) => String(t.faturaId))
  )
  const deletedNormNos = new Set(
    deletedItems
      .map((t) => normalizeInvoiceNo(t.faturaNo))
      .filter((n) => n.length > 0)
  )

  const currentFaturalar: FaturaKayit[] = Array.isArray(existingPrefs.faturalar)
    ? [...existingPrefs.faturalar]
    : []

  const nextFaturalar = currentFaturalar.filter((inv) => {
    const invId = inv.id !== undefined && inv.id !== null ? String(inv.id) : ''
    const invNormNo = normalizeInvoiceNo(inv.faturaNo)

    const matchedDeleted =
      (invId && deletedFaturaIds.has(invId)) ||
      (inv.tutanakId && idSet.has(inv.tutanakId)) ||
      Boolean(invNormNo && deletedNormNos.has(invNormNo))

    if (!matchedDeleted) return true

    // Bağımsız / Mali Hizmetler faturasını koru
    if (!isTutanakOwnedInvoice(inv, idSet)) return true

    // Başka bir kalan tutanak hâlâ bu faturayı kullanıyorsa koru
    if (isInvoiceReferencedByAny(inv, remainingTutanaklar)) return true

    return false
  })

  const summary = resolveTopLevelFaturaSummary(nextFaturalar)
  const nextPrefs: Record<string, any> = {
    ...existingPrefs,
    kabulTutanaklari: remainingTutanaklar,
    faturalar: nextFaturalar
  }
  if (summary.faturaNo) {
    nextPrefs.faturaNo = summary.faturaNo
    nextPrefs.faturaTarihi = summary.faturaTarihi || undefined
  } else {
    delete nextPrefs.faturaNo
    delete nextPrefs.faturaTarihi
  }

  return {
    nextPrefs,
    nextTutanaklar: remainingTutanaklar,
    nextFaturalar,
    faturaNo: summary.faturaNo,
    faturaTarihi: summary.faturaTarihi
  }
}

export interface ReconcileSaveInvoiceFromMaliParams {
  existingPrefs: Record<string, any>
  invoice: FaturaKayit
  prevInvoice?: FaturaKayit | null
  now?: () => number
}

export type ReconcileSaveInvoiceFromMaliResult =
  | {
      ok: false
      reason: 'duplicate'
      error: string
    }
  | {
      ok: true
      nextPrefs: Record<string, any>
      nextFaturalar: FaturaKayit[]
      nextTutanaklar: KabulTutanakItem[]
      savedInvoice: FaturaKayit
      faturaNo: string
      faturaTarihi: string
    }

/**
 * Mali Hizmetler (`DosyalarVeFaturalariTab`) üzerinden fatura ekleme/güncelleme
 * akışını `kabulTutanaklari` ile kararlı `faturaId` / `tutanakId` sahipliği
 * üzerinden senkronize eder.
 */
export function reconcileSaveInvoiceFromMali({
  existingPrefs,
  invoice,
  prevInvoice,
  now = () => Date.now()
}: ReconcileSaveInvoiceFromMaliParams): ReconcileSaveInvoiceFromMaliResult {
  const existingInvoices: FaturaKayit[] = Array.isArray(existingPrefs.faturalar)
    ? [...existingPrefs.faturalar]
    : []

  const trimmedNo = (invoice.faturaNo ?? '').trim()
  const normNo = normalizeInvoiceNo(trimmedNo)
  const targetId = prevInvoice?.id ?? invoice.id

  const isDuplicate = existingInvoices.some(
    (item) => normalizeInvoiceNo(item.faturaNo) === normNo && String(item.id) !== String(targetId)
  )
  if (isDuplicate) {
    return {
      ok: false,
      reason: 'duplicate',
      error: `Hata: "${trimmedNo}" numaralı fatura bu dosyada zaten kayıtlıdır.`
    }
  }

  const existingIdx = existingInvoices.findIndex((item) => String(item.id) === String(targetId))
  const currentRecord = existingIdx !== -1 ? existingInvoices[existingIdx] : prevInvoice || undefined

  const savedInvoice: FaturaKayit = {
    ...invoice,
    id: currentRecord?.id ?? invoice.id,
    faturaNo: trimmedNo,
    // Mevcut kaynağını koru (kabul_tutanagi faturası mali_giris'e ezilmesin)
    kaynak: currentRecord?.kaynak ?? invoice.kaynak ?? 'mali_giris',
    tutanakId: currentRecord?.tutanakId ?? invoice.tutanakId
  }

  if (existingIdx !== -1) {
    existingInvoices[existingIdx] = savedInvoice
  } else {
    existingInvoices.push(savedInvoice)
  }

  const currentTutanaklar: KabulTutanakItem[] = Array.isArray(existingPrefs.kabulTutanaklari)
    ? [...existingPrefs.kabulTutanaklari]
    : []

  const oldNormNo = normalizeInvoiceNo(currentRecord?.faturaNo)
  let tutIdx = -1

  if (savedInvoice.tutanakId) {
    tutIdx = currentTutanaklar.findIndex((t) => String(t.id) === String(savedInvoice.tutanakId))
  }
  if (tutIdx === -1) {
    tutIdx = currentTutanaklar.findIndex(
      (t) =>
        t.faturaId !== undefined &&
        t.faturaId !== null &&
        String(t.faturaId) === String(savedInvoice.id)
    )
  }
  if (tutIdx === -1 && oldNormNo) {
    tutIdx = currentTutanaklar.findIndex((t) => normalizeInvoiceNo(t.faturaNo) === oldNormNo)
  }
  if (tutIdx === -1 && normNo) {
    tutIdx = currentTutanaklar.findIndex((t) => normalizeInvoiceNo(t.faturaNo) === normNo)
  }

  const ts = now()
  if (tutIdx !== -1) {
    const existingTut = currentTutanaklar[tutIdx]
    const updatedTut: KabulTutanakItem = {
      ...existingTut,
      tutanakNo: (savedInvoice.tutanakNo ?? '').trim() || existingTut.tutanakNo,
      tutanakTarihi: savedInvoice.tutanakTarihi || existingTut.tutanakTarihi || savedInvoice.faturaTarihi,
      faturaId: savedInvoice.id,
      faturaNo: savedInvoice.faturaNo,
      faturaTarihi: savedInvoice.faturaTarihi || existingTut.faturaTarihi,
      irsaliyeNo: (savedInvoice.irsaliyeNo ?? '').trim() || existingTut.irsaliyeNo,
      teslimYeri: (savedInvoice.teslimYeri ?? '').trim() || existingTut.teslimYeri,
      durum: savedInvoice.durum === 'iptal' ? 'red' : 'kabul',
      tutar: Number(savedInvoice.firmaTutar) || existingTut.tutar
    }
    currentTutanaklar[tutIdx] = updatedTut
    savedInvoice.tutanakId = updatedTut.id
    savedInvoice.tutanakNo = updatedTut.tutanakNo || savedInvoice.tutanakNo
  } else {
    const newTutId = `tut_${ts}`
    const newTutNo =
      (savedInvoice.tutanakNo ?? '').trim() || `KT-${new Date(ts).getFullYear()}-001`
    const newTut: KabulTutanakItem = {
      id: newTutId,
      tutanakNo: newTutNo,
      tutanakTarihi: savedInvoice.tutanakTarihi || savedInvoice.faturaTarihi,
      faturaId: savedInvoice.id,
      faturaNo: savedInvoice.faturaNo,
      faturaTarihi: savedInvoice.faturaTarihi,
      irsaliyeNo: (savedInvoice.irsaliyeNo ?? '').trim() || undefined,
      teslimYeri: (savedInvoice.teslimYeri ?? '').trim() || undefined,
      durum: savedInvoice.durum === 'iptal' ? 'red' : 'kabul',
      tutar: Number(savedInvoice.firmaTutar) || 0,
      notlar:
        (savedInvoice.aciklama ?? '').trim() ||
        `${savedInvoice.faturaNo} faturasına ait muayene kabul kaydı.`,
      created_at: new Date(ts).toISOString()
    }
    currentTutanaklar.push(newTut)
    savedInvoice.tutanakId = newTutId
    savedInvoice.tutanakNo = newTutNo
  }

  // Güncellenmiş fatura bağlantısını diziye geri yaz
  const finalInvIdx = existingInvoices.findIndex((item) => String(item.id) === String(savedInvoice.id))
  if (finalInvIdx !== -1) {
    existingInvoices[finalInvIdx] = savedInvoice
  }

  const silinenListe: string[] = Array.isArray(existingPrefs.silinenFaturaNolari)
    ? existingPrefs.silinenFaturaNolari
        .map((x: any) => normalizeInvoiceNo(String(x || '')))
        .filter(Boolean)
    : []
  const nextSilinen = new Set(silinenListe)
  if (normNo) nextSilinen.delete(normNo)
  if (oldNormNo && oldNormNo !== normNo) {
    nextSilinen.add(oldNormNo)
  }

  const summary = resolveTopLevelFaturaSummary(existingInvoices)
  const nextPrefs: Record<string, any> = {
    ...existingPrefs,
    faturalar: existingInvoices,
    kabulTutanaklari: currentTutanaklar,
    silinenFaturaNolari: Array.from(nextSilinen)
  }
  if (summary.faturaNo) {
    nextPrefs.faturaNo = summary.faturaNo
    nextPrefs.faturaTarihi = summary.faturaTarihi || undefined
  } else {
    delete nextPrefs.faturaNo
    delete nextPrefs.faturaTarihi
  }

  return {
    ok: true,
    nextPrefs,
    nextFaturalar: existingInvoices,
    nextTutanaklar: currentTutanaklar,
    savedInvoice,
    faturaNo: summary.faturaNo,
    faturaTarihi: summary.faturaTarihi
  }
}
