import Database from 'better-sqlite3'
import type { TeminImportResult } from '../../shared/types'
import type { MuhasebeDatabase } from './muhasebeDatabase'

/**
 * Temin 360 `.temin` (SQLite) dosyasını salt-okunur açarak
 * kurum bilgilerini, mali yılı ve bütçe ödenek tertiplerini okur.
 */
export function importFromTeminFile(
  filePath: string,
  targetDb: MuhasebeDatabase
): TeminImportResult {
  const source = new Database(filePath, { readonly: true, fileMustExist: true })
  try {
    const tables = new Set(
      (
        source
          .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
          .all() as Array<{ name: string }>
      ).map((r) => r.name)
    )

    let kurumAdi: string | undefined
    let muhasebeBirimKodu: string | undefined
    let muhasebeBirimAdi: string | undefined
    let harcamaBirimKodu: string | undefined
    let harcamaBirimAdi: string | undefined
    let fonksiyonelKod = '01.3.9.00'
    let finansmanKod = '5'

    if (tables.has('TANIM_Kurum')) {
      const kurum = source
        .prepare('SELECT * FROM TANIM_Kurum WHERE COALESCE(is_deleted, 0) = 0 ORDER BY id ASC LIMIT 1')
        .get() as Record<string, unknown> | undefined

      if (kurum) {
        kurumAdi = typeof kurum.kurum_adi === 'string' && kurum.kurum_adi.trim()
          ? kurum.kurum_adi.trim()
          : undefined
        muhasebeBirimKodu = typeof kurum.muhasebe_birim_kodu === 'string' ? kurum.muhasebe_birim_kodu : undefined
        muhasebeBirimAdi = typeof kurum.muhasebe_birim_adi === 'string' ? kurum.muhasebe_birim_adi : undefined
        harcamaBirimKodu = typeof kurum.harcama_birim_kodu === 'string' ? kurum.harcama_birim_kodu : undefined
        harcamaBirimAdi = typeof kurum.harcama_birim_adi === 'string' ? kurum.harcama_birim_adi : undefined
        if (typeof kurum.fonksiyonel_kod === 'string' && kurum.fonksiyonel_kod.trim()) {
          fonksiyonelKod = kurum.fonksiyonel_kod.trim()
        }
        if (typeof kurum.finansman_kodu === 'string' && kurum.finansman_kodu.trim()) {
          finansmanKod = kurum.finansman_kodu.trim()
        }
      }
    }

    let maliYil: number | undefined
    let importedBudgetCount = 0

    if (tables.has('TANIM_ButceOdenek')) {
      const rows = source
        .prepare('SELECT * FROM TANIM_ButceOdenek ORDER BY butce_yili DESC, id ASC')
        .all() as Array<Record<string, unknown>>

      const existingKeys = new Set(
        targetDb
          .listBudgetItems()
          .map((b) => `${b.yil}|${b.kurumsal_kod}|${b.ekonomik_kod}`)
      )

      for (const r of rows) {
        const yil = Number(r.butce_yili) || new Date().getFullYear()
        if (!maliYil) maliYil = yil

        const kurumsal =
          typeof r.kurumsal_kod === 'string' && r.kurumsal_kod.trim()
            ? r.kurumsal_kod.trim()
            : harcamaBirimKodu || '00.00.00.00'
        const ekonomik =
          typeof r.butce_kodu === 'string' && r.butce_kodu.trim()
            ? r.butce_kodu.trim()
            : '03.2.1.01'
        const key = `${yil}|${kurumsal}|${ekonomik}`
        if (existingKeys.has(key)) continue

        const odenekTl = Number(r.yillik_odenek) || 0
        targetDb.createBudgetItem({
          yil,
          kurumsal_kod: kurumsal,
          fonksiyonel_kod: fonksiyonelKod,
          finansman_kod: finansmanKod,
          ekonomik_kod: ekonomik,
          aciklama:
            typeof r.butce_kalemi === 'string' && r.butce_kalemi.trim()
              ? r.butce_kalemi.trim()
              : `${ekonomik} Bütçe Tertibi`,
          baslangic_odenek_kurus: Math.round(odenekTl * 100)
        })
        existingKeys.add(key)
        importedBudgetCount++
      }
    }

    return {
      canceled: false,
      filePath,
      kurumAdi,
      maliYil,
      muhasebeBirimKodu,
      muhasebeBirimAdi,
      harcamaBirimKodu,
      harcamaBirimAdi,
      importedBudgetCount
    }
  } finally {
    source.close()
  }
}
