import {
  IPC_PROCUREMENT_CHANNELS,
  type HomeActiveDosyaSummaryDto,
  type HomeAnnouncementLogRowDto,
  type HomeAnnouncementRecentFileRowDto,
  type HomeAnnouncementsDataDto,
  type HomeAnnouncementTrashedFileRowDto,
  type HomeBirimHarcamaStatDto,
  type HomeDashboardStatsDto,
  type HomeDashboardStatsInputDto,
  type HomeKikLimitStatDto,
  type HomePriceResearchItemDto,
  type HomeReferenceMetaDto,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface HomeIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

const AYLAR_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık'
]

async function inspectSchema(sqlExecutor: MainSqlExecutor): Promise<{
  tables: Set<string>
  getCols: (table: string) => Promise<Set<string>>
}> {
  const tablesRows = await sqlExecutor
    .query<{ name: string }>("SELECT name FROM sqlite_master WHERE type IN ('table', 'view')")
    .catch(() => [])
  const tables = new Set<string>(tablesRows.map((r) => String(r.name).toLowerCase()))
  const colsCache = new Map<string, Set<string>>()

  const getCols = async (table: string): Promise<Set<string>> => {
    const key = table.toLowerCase()
    if (colsCache.has(key)) return colsCache.get(key)!
    if (!tables.has(key)) {
      const empty = new Set<string>()
      colsCache.set(key, empty)
      return empty
    }
    const rows = await sqlExecutor
      .query<{ name: string }>(`PRAGMA table_info("${table}")`)
      .catch(() => [])
    const set = new Set<string>(rows.map((r) => String(r.name).toLowerCase()))
    colsCache.set(key, set)
    return set
  }

  return { tables, getCols }
}

function validatePositiveId(rawId: unknown): number {
  const id = Number(rawId)
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error('Geçersiz dosya kimliği.')
  }
  return id
}

export function registerHomeIpc(deps: HomeIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.HOME_GET_DASHBOARD_STATS,
    (event, input?: HomeDashboardStatsInputDto) =>
      handleSafeMainQuery<HomeDashboardStatsDto>(
        event,
        IPC_PROCUREMENT_CHANNELS.HOME_GET_DASHBOARD_STATS,
        async () => {
          const filterMode = input?.filterMode ?? 'all'
          const limitType = input?.limitType || 'buyuksehir'
          const { tables, getCols } = await inspectSchema(sqlExecutor)

          const [dosyaCols, birimCols] = await Promise.all([
            getCols('DATA_TeminDosyasi'),
            getCols('TANIM_Birim')
          ])

          const hasIhaleTipi = dosyaCols.has('ihale_tipi')
          const hasIsDeleted = dosyaCols.has('is_deleted')
          const hasDurumAsamaId = dosyaCols.has('durum_asama_id')
          const hasYaklasikMaliyet = dosyaCols.has('yaklasik_maliyet')
          const hasNetOdenen = dosyaCols.has('net_odenen')
          const hasTur = dosyaCols.has('tur')
          const hasFirmaId = dosyaCols.has('firma_id')
          const hasBirimId = dosyaCols.has('birim_id')
          const hasBirim = dosyaCols.has('birim')
          const hasHarcamaBirimi = dosyaCols.has('harcama_birimi')
          const hasIhtiyacYeri = dosyaCols.has('ihtiyac_yeri')
          const hasCreatedAt = dosyaCols.has('created_at')

          const isDelWhere = hasIsDeleted ? '(is_deleted = 0 OR is_deleted IS NULL)' : '1=1'
          const isDelWhereD = hasIsDeleted ? '(d.is_deleted = 0 OR d.is_deleted IS NULL)' : '1=1'

          let modeFilter = ''
          if (hasIhaleTipi) {
            if (filterMode === 'dogrudan_temin') {
              modeFilter =
                " AND (LOWER(COALESCE(ihale_tipi, '')) LIKE '%temin%' OR LOWER(COALESCE(ihale_tipi, '')) LIKE '%22/%' OR ihale_tipi IS NULL OR ihale_tipi = '')"
            } else if (filterMode === 'ihale') {
              modeFilter =
                " AND (LOWER(COALESCE(ihale_tipi, '')) LIKE '%açık%' OR LOWER(COALESCE(ihale_tipi, '')) LIKE '%acik%' OR LOWER(COALESCE(ihale_tipi, '')) LIKE '%ihale%' OR LOWER(COALESCE(ihale_tipi, '')) LIKE '%pazarlık%' OR LOWER(COALESCE(ihale_tipi, '')) LIKE '%pazarlik%' OR LOWER(COALESCE(ihale_tipi, '')) LIKE '%hakediş%' OR LOWER(COALESCE(ihale_tipi, '')) LIKE '%hakedis%') AND NOT (LOWER(COALESCE(ihale_tipi, '')) LIKE '%temin%' OR LOWER(COALESCE(ihale_tipi, '')) LIKE '%22/%')"
            }
          } else if (filterMode === 'ihale') {
            modeFilter = ' AND 1=0'
          }

          // 1. Dosya sayısı
          const dosyaRows = tables.has('data_temindosyasi')
            ? await sqlExecutor.query<{ count: number }>(
                `SELECT COUNT(*) as count FROM DATA_TeminDosyasi WHERE ${isDelWhere}${modeFilter}`
              )
            : []
          const ihaleDosyaSayisi = Number(dosyaRows[0]?.count || 0)

          // 2-3, 10-11. Simple entity counts
          const countTable = async (tableName: string): Promise<number> => {
            if (!tables.has(tableName.toLowerCase())) return 0
            const rows = await sqlExecutor
              .query<{ count: number }>(`SELECT COUNT(*) as count FROM ${tableName}`)
              .catch(() => [])
            return Number(rows[0]?.count || 0)
          }

          const [
            kayitliFirmaSayisi,
            kayitliPersonelSayisi,
            kayitliBirimSayisi,
            kayitliAmbarSayisi
          ] = await Promise.all([
            countTable('TANIM_Firma'),
            countTable('TANIM_Personel'),
            countTable('TANIM_Birim'),
            countTable('TANIM_Ambar')
          ])

          // 4. Toplam Yaklaşık Maliyet
          let toplamYaklasikMaliyet = 0
          if (hasYaklasikMaliyet) {
            const rows = await sqlExecutor.query<{ total: number }>(
              `SELECT COALESCE(SUM(yaklasik_maliyet), 0) as total FROM DATA_TeminDosyasi WHERE ${isDelWhere}${modeFilter}`
            )
            toplamYaklasikMaliyet = Number(rows[0]?.total || 0)
          }

          // 5. Türlere Göre Yaklaşık Maliyetler
          let malYaklasikMaliyet = 0
          let hizmetYaklasikMaliyet = 0
          let yapimYaklasikMaliyet = 0
          let danismanlikYaklasikMaliyet = 0
          if (hasTur && hasYaklasikMaliyet) {
            const rows = await sqlExecutor.query<{ tur: string; total: number }>(
              `SELECT tur, COALESCE(SUM(yaklasik_maliyet), 0) as total FROM DATA_TeminDosyasi WHERE ${isDelWhere}${modeFilter} GROUP BY tur`
            )
            for (const row of rows) {
              if (row.tur === 'mal') malYaklasikMaliyet = Number(row.total || 0)
              else if (row.tur === 'hizmet') hizmetYaklasikMaliyet = Number(row.total || 0)
              else if (row.tur === 'yapim_isi' || row.tur === 'yapim')
                yapimYaklasikMaliyet = Number(row.total || 0)
              else if (row.tur === 'danismanlik')
                danismanlikYaklasikMaliyet = Number(row.total || 0)
            }
          }

          // 6. Aylık Harcamalar
          let aylikHarcamalar = AYLAR_TR.map((ay) => ({ ay, tutar: 0 }))
          if (hasCreatedAt && hasYaklasikMaliyet) {
            const rows = await sqlExecutor.query<{ ay_no: string; total: number }>(
              `SELECT strftime('%m', created_at) as ay_no, COALESCE(SUM(yaklasik_maliyet), 0) as total FROM DATA_TeminDosyasi WHERE ${isDelWhere}${modeFilter} GROUP BY ay_no ORDER BY ay_no ASC`
            )
            aylikHarcamalar = AYLAR_TR.map((ay, index) => {
              const ayStr = String(index + 1).padStart(2, '0')
              const found = rows.find((item) => item.ay_no === ayStr)
              return { ay, tutar: found ? Number(found.total) || 0 : 0 }
            })
          }

          // 7. İhalelere Seçilen Firma Sayısı
          let ihalelereSecilenFirmaSayisi = 0
          if (hasFirmaId) {
            const rows = await sqlExecutor.query<{ count: number }>(
              `SELECT COUNT(DISTINCT firma_id) as count FROM DATA_TeminDosyasi WHERE firma_id IS NOT NULL AND ${isDelWhere}${modeFilter}`
            )
            ihalelereSecilenFirmaSayisi = Number(rows[0]?.count || 0)
          }

          // 8. İhalelere Katılan Firma Sayısı
          let ihalelereKatilanFirmaSayisi = 0
          if (tables.has('data_teminfirma') && tables.has('data_temindosyasi')) {
            const rows = await sqlExecutor
              .query<{ count: number }>(
                `SELECT COUNT(DISTINCT firma_id) as count FROM DATA_TeminFirma WHERE temin_dosya_id IN (SELECT id FROM DATA_TeminDosyasi WHERE ${isDelWhere}${modeFilter})`
              )
              .catch(() => [])
            ihalelereKatilanFirmaSayisi = Number(rows[0]?.count || 0)
          }

          // 9. İhale Edilen Kalem / Malzeme Sayısı
          let ihaleEdilenMalzemeSayisi = 0
          if (tables.has('data_teminkalem') && tables.has('data_temindosyasi')) {
            const rows = await sqlExecutor
              .query<{ count: number }>(
                `SELECT COUNT(*) as count FROM DATA_TeminKalem WHERE temin_dosya_id IN (SELECT id FROM DATA_TeminDosyasi WHERE ${isDelWhere}${modeFilter})`
              )
              .catch(() => [])
            ihaleEdilenMalzemeSayisi = Number(rows[0]?.count || 0)
          }

          // 12-13. Aktif / Tamamlanan Dosya Sayısı
          let aktifDosyaSayisi = ihaleDosyaSayisi
          let tamamlananDosyaSayisi = 0
          if (hasDurumAsamaId) {
            const [aktifRows, doneRows] = await Promise.all([
              sqlExecutor.query<{ count: number }>(
                `SELECT COUNT(*) as count FROM DATA_TeminDosyasi WHERE ${isDelWhere} AND (durum_asama_id < 5 OR durum_asama_id IS NULL)${modeFilter}`
              ),
              sqlExecutor.query<{ count: number }>(
                `SELECT COUNT(*) as count FROM DATA_TeminDosyasi WHERE ${isDelWhere} AND durum_asama_id = 5${modeFilter}`
              )
            ])
            aktifDosyaSayisi = Number(aktifRows[0]?.count || 0)
            tamamlananDosyaSayisi = Number(doneRows[0]?.count || 0)
          }

          // 14. Dosya Türlerine Göre Sayılar
          let malDosyaSayisi = 0
          let hizmetDosyaSayisi = 0
          let yapimDosyaSayisi = 0
          let danismanlikDosyaSayisi = 0
          if (hasTur) {
            const rows = await sqlExecutor.query<{ tur: string; count: number }>(
              `SELECT tur, COUNT(*) as count FROM DATA_TeminDosyasi WHERE ${isDelWhere}${modeFilter} GROUP BY tur`
            )
            for (const row of rows) {
              if (row.tur === 'mal') malDosyaSayisi = Number(row.count || 0)
              else if (row.tur === 'hizmet') hizmetDosyaSayisi = Number(row.count || 0)
              else if (row.tur === 'yapim' || row.tur === 'yapim_isi')
                yapimDosyaSayisi = Number(row.count || 0)
              else if (row.tur === 'danismanlik') danismanlikDosyaSayisi = Number(row.count || 0)
            }
          }

          // 15. En Çok Seçilen Firma
          let enCokSecilenFirma: { unvan: string; count: number } | null = null
          if (hasFirmaId && tables.has('tanim_firma')) {
            const rows = await sqlExecutor
              .query<{ unvan: string; count: number }>(
                `SELECT f.unvan, COUNT(*) as count FROM DATA_TeminDosyasi d JOIN TANIM_Firma f ON d.firma_id = f.id WHERE d.firma_id IS NOT NULL AND ${isDelWhereD}${modeFilter} GROUP BY d.firma_id ORDER BY count DESC LIMIT 1`
              )
              .catch(() => [])
            if (rows[0]) {
              enCokSecilenFirma = {
                unvan: rows[0].unvan,
                count: Number(rows[0].count || 0)
              }
            }
          }

          // 16. En Çok Harcama Yapan Birim
          const birimFieldCandidates: string[] = []
          if (hasBirim) birimFieldCandidates.push("NULLIF(TRIM(d.birim), '')")
          if (hasHarcamaBirimi) birimFieldCandidates.push("NULLIF(TRIM(d.harcama_birimi), '')")
          if (tables.has('tanim_birim') && birimCols.has('birim_adi'))
            birimFieldCandidates.push("NULLIF(TRIM(b.birim_adi), '')")
          if (tables.has('tanim_birim') && birimCols.has('ad'))
            birimFieldCandidates.push("NULLIF(TRIM(b.ad), '')")
          if (hasIhtiyacYeri) birimFieldCandidates.push("NULLIF(TRIM(d.ihtiyac_yeri), '')")
          birimFieldCandidates.push("'Belirtilmemiş Birim'")
          const birimFieldExpr = `COALESCE(${birimFieldCandidates.join(', ')})`

          const costSumExpr =
            hasNetOdenen && hasYaklasikMaliyet
              ? 'SUM(CASE WHEN d.yaklasik_maliyet > 0 THEN d.yaklasik_maliyet WHEN d.net_odenen > 0 THEN d.net_odenen ELSE 0 END)'
              : hasYaklasikMaliyet
                ? 'SUM(d.yaklasik_maliyet)'
                : hasNetOdenen
                  ? 'SUM(d.net_odenen)'
                  : '0'

          const birimJoinClause =
            tables.has('tanim_birim') && hasBirimId
              ? 'LEFT JOIN TANIM_Birim b ON d.birim_id = b.id'
              : ''

          let enCokHarcamaYapanBirim: { birim_adi: string; total: number } | null = null
          if (tables.has('data_temindosyasi')) {
            const topBirimRows = await sqlExecutor
              .query<{ birim_adi: string; total: number }>(
                `SELECT ${birimFieldExpr} as birim_adi, ${costSumExpr} as total
                 FROM DATA_TeminDosyasi d
                 ${birimJoinClause}
                 WHERE ${isDelWhereD}${modeFilter}
                 GROUP BY 1
                 ORDER BY total DESC
                 LIMIT 1`
              )
              .catch(() => [])
            if (topBirimRows[0]) {
              enCokHarcamaYapanBirim = {
                birim_adi: topBirimRows[0].birim_adi,
                total: Number(topBirimRows[0].total) || 0
              }
            }
          }

          // 17. İhale Tipi Bazlı Dağılım
          let dogrudanTeminSayisi = 0
          let dogrudanTeminMaliyet = 0
          let acikIhaleSayisi = 0
          let acikIhaleMaliyet = 0
          let pazarlikSayisi = 0
          let pazarlikMaliyet = 0
          let hakediseSayisi = 0
          let hakediseMaliyet = 0

          if (hasIhaleTipi) {
            const ymField = hasYaklasikMaliyet ? 'yaklasik_maliyet' : '0'
            const rows = await sqlExecutor.query<{ tip: string; sayi: number; maliyet: number }>(
              `SELECT
                 CASE
                   WHEN LOWER(COALESCE(ihale_tipi, '')) LIKE '%temin%' OR LOWER(COALESCE(ihale_tipi, '')) LIKE '%22/%' THEN 'dogrudan_temin'
                   WHEN LOWER(COALESCE(ihale_tipi, '')) LIKE '%pazarlık%' OR LOWER(COALESCE(ihale_tipi, '')) LIKE '%pazarlik%' THEN 'pazarlik'
                   WHEN LOWER(COALESCE(ihale_tipi, '')) LIKE '%açık%' OR LOWER(COALESCE(ihale_tipi, '')) LIKE '%acik%' OR LOWER(COALESCE(ihale_tipi, '')) LIKE '%ihale%' THEN 'acik_ihale'
                   WHEN LOWER(COALESCE(ihale_tipi, '')) LIKE '%hakediş%' OR LOWER(COALESCE(ihale_tipi, '')) LIKE '%hakedis%' THEN 'hakedis'
                   ELSE 'dogrudan_temin'
                 END as tip,
                 COUNT(*) as sayi,
                 COALESCE(SUM(${ymField}), 0) as maliyet
               FROM DATA_TeminDosyasi
               WHERE ${isDelWhere}${modeFilter}
               GROUP BY 1`
            )
            for (const row of rows) {
              if (row.tip === 'pazarlik') {
                pazarlikSayisi = Number(row.sayi || 0)
                pazarlikMaliyet = Number(row.maliyet || 0)
              } else if (row.tip === 'acik_ihale') {
                acikIhaleSayisi = Number(row.sayi || 0)
                acikIhaleMaliyet = Number(row.maliyet || 0)
              } else if (row.tip === 'hakedis') {
                hakediseSayisi = Number(row.sayi || 0)
                hakediseMaliyet = Number(row.maliyet || 0)
              } else {
                dogrudanTeminSayisi += Number(row.sayi || 0)
                dogrudanTeminMaliyet += Number(row.maliyet || 0)
              }
            }
          } else {
            dogrudanTeminSayisi = ihaleDosyaSayisi
            dogrudanTeminMaliyet = toplamYaklasikMaliyet
          }

          // 18. Birimler Bazında Harcama Analizi
          const birimIdExpr =
            tables.has('tanim_birim') && hasBirimId
              ? 'COALESCE(b.id, d.birim_id, MIN(d.id))'
              : hasBirimId
                ? 'COALESCE(d.birim_id, MIN(d.id))'
                : 'MIN(d.id)'

          const rawBirimHarcama = tables.has('data_temindosyasi')
            ? await sqlExecutor
                .query<{
                  id: number
                  birim_adi: string
                  dosya_sayisi: number
                  yaklasik_maliyet: number
                  net_odenen: number
                  toplam_harcama: number
                }>(
                  `SELECT
                     ${birimIdExpr} as id,
                     ${birimFieldExpr} as birim_adi,
                     COUNT(d.id) as dosya_sayisi,
                     COALESCE(SUM(${hasYaklasikMaliyet ? 'd.yaklasik_maliyet' : '0'}), 0) as yaklasik_maliyet,
                     COALESCE(SUM(${hasNetOdenen ? 'd.net_odenen' : '0'}), 0) as net_odenen,
                     COALESCE(${costSumExpr}, 0) as toplam_harcama
                   FROM DATA_TeminDosyasi d
                   ${birimJoinClause}
                   WHERE ${isDelWhereD}${modeFilter}
                   GROUP BY 2
                   HAVING toplam_harcama > 0 OR dosya_sayisi > 0
                   ORDER BY toplam_harcama DESC, dosya_sayisi DESC`
                )
                .catch(() => [])
            : []

          const totalBirimHarcama = rawBirimHarcama.reduce(
            (acc, curr) => acc + (Number(curr.toplam_harcama) || 0),
            0
          )
          const birimHarcamalari: HomeBirimHarcamaStatDto[] = rawBirimHarcama.map((b) => ({
            id: Number(b.id),
            birim_adi: b.birim_adi || 'Birim Belirtilmemiş',
            dosya_sayisi: Number(b.dosya_sayisi) || 0,
            toplam_harcama: Number(b.toplam_harcama) || 0,
            yaklasik_maliyet: Number(b.yaklasik_maliyet) || 0,
            net_odenen: Number(b.net_odenen) || 0,
            yuzde:
              totalBirimHarcama > 0
                ? Math.round(((Number(b.toplam_harcama) || 0) / totalBirimHarcama) * 100)
                : 0
          }))

          // 19. KİK 22/d Tek Alım Eşiği ve Madde 62/ı %10 Yıllık Ödenek Tavanı Analizi
          let kikLimitStat: HomeKikLimitStatDto | null = null
          try {
            const limitDonemleri = tables.has('tanim_kiklimitdonemleri')
              ? await sqlExecutor.query<Record<string, unknown>>(
                  'SELECT * FROM TANIM_KikLimitDonemleri ORDER BY donem_kodu DESC'
                )
              : []
            const currentYear = String(new Date().getFullYear())
            const activeDonem =
              limitDonemleri.find((d) => String(d.donem_kodu) === currentYear) ||
              limitDonemleri[0] ||
              null

            const activeYearNum =
              parseInt(String(activeDonem?.donem_kodu || currentYear), 10) ||
              new Date().getFullYear()
            const tekAlimEsigi = activeDonem
              ? limitType === 'buyuksehir'
                ? Number(activeDonem.buyuksehir_limit || 0)
                : Number(activeDonem.diger_limit || 0)
              : 0

            let yillikOdenekToplam = 0
            let odenekKalemSayisi = 0
            if (tables.has('tanim_butceodenek')) {
              const odenekRows = await sqlExecutor.query<{
                kalem_sayisi: number
                toplam_odenek: number
              }>(
                `SELECT COUNT(*) as kalem_sayisi, COALESCE(SUM(yillik_odenek), 0) as toplam_odenek
                 FROM TANIM_ButceOdenek
                 WHERE butce_yili = ?`,
                [activeYearNum]
              )
              if (odenekRows[0]) {
                odenekKalemSayisi = Number(odenekRows[0].kalem_sayisi) || 0
                yillikOdenekToplam = Number(odenekRows[0].toplam_odenek) || 0
              }
            }

            if (activeDonem || yillikOdenekToplam > 0) {
              const yuzdeOnTavan = yillikOdenekToplam * 0.1
              const hasOdenekTanim = yillikOdenekToplam > 0
              const harcananTutar = dogrudanTeminMaliyet || toplamYaklasikMaliyet || 0
              const kalanTutar = hasOdenekTanim ? Math.max(0, yuzdeOnTavan - harcananTutar) : 0
              const tuketimYuzdesi =
                hasOdenekTanim && yuzdeOnTavan > 0
                  ? Math.min(100, Math.round((harcananTutar / yuzdeOnTavan) * 1000) / 10)
                  : 0

              let durum: HomeKikLimitStatDto['durum'] = 'tanimsiz'
              if (hasOdenekTanim) {
                if (harcananTutar > yuzdeOnTavan) durum = 'asildi'
                else if (tuketimYuzdesi >= 85) durum = 'kritik'
                else if (tuketimYuzdesi >= 65) durum = 'uyari'
                else durum = 'normal'
              }

              kikLimitStat = {
                donem_kodu: String(activeDonem?.donem_kodu || activeYearNum),
                baslangic_tarihi: String(
                  activeDonem?.baslangic_tarihi || `${activeYearNum}-01-01`
                ),
                bitis_tarihi: String(activeDonem?.bitis_tarihi || `${activeYearNum}-12-31`),
                limit: hasOdenekTanim ? yuzdeOnTavan : tekAlimEsigi,
                tekAlimEsigi,
                yillikOdenekToplam,
                yuzdeOnTavan,
                odenekKalemSayisi,
                hasOdenekTanim,
                harcananTutar,
                kalanTutar,
                tuketimYuzdesi,
                durum,
                limitType
              }
            }
          } catch {
            // ignore optional KİK limit computation errors
          }

          return {
            ihaleDosyaSayisi,
            kayitliFirmaSayisi,
            kayitliPersonelSayisi,
            toplamYaklasikMaliyet,
            malYaklasikMaliyet,
            hizmetYaklasikMaliyet,
            yapimYaklasikMaliyet,
            danismanlikYaklasikMaliyet,
            aylikHarcamalar,
            ihalelereSecilenFirmaSayisi,
            ihalelereKatilanFirmaSayisi,
            ihaleEdilenMalzemeSayisi,
            kayitliBirimSayisi,
            kayitliAmbarSayisi,
            aktifDosyaSayisi,
            tamamlananDosyaSayisi,
            malDosyaSayisi,
            hizmetDosyaSayisi,
            yapimDosyaSayisi,
            danismanlikDosyaSayisi,
            enCokSecilenFirma,
            enCokHarcamaYapanBirim,
            dogrudanTeminSayisi,
            dogrudanTeminMaliyet,
            acikIhaleSayisi,
            acikIhaleMaliyet,
            pazarlikSayisi,
            pazarlikMaliyet,
            hakediseSayisi,
            hakediseMaliyet,
            birimHarcamalari,
            kikLimitStat
          }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.HOME_GET_ACTIVE_DOSYA_SUMMARY,
    (event, params: { dossierId: number }) =>
      handleSafeMainQuery<HomeActiveDosyaSummaryDto | null>(
        event,
        IPC_PROCUREMENT_CHANNELS.HOME_GET_ACTIVE_DOSYA_SUMMARY,
        async () => {
          const dossierId = validatePositiveId(params?.dossierId)
          const [dosyaRows, firmaCountRows, kalemCountRows] = await Promise.all([
            sqlExecutor.query<Record<string, unknown>>(
              `SELECT
                 d.temin_no, d.konu, d.tur, d.yaklasik_maliyet, d.butce_kodu, d.ihale_sekli,
                 d.kdv, d.teklif_sozlesme_turu, d.tekrar_no, d.durum_asama_id,
                 b.birim_adi,
                 f.unvan as firma_unvani
               FROM DATA_TeminDosyasi d
               LEFT JOIN TANIM_Birim b ON d.birim_id = b.id
               LEFT JOIN TANIM_Firma f ON d.firma_id = f.id
               WHERE d.id = ?
               LIMIT 1`,
              [dossierId]
            ),
            sqlExecutor
              .query<{ count: number }>(
                'SELECT COUNT(*) as count FROM DATA_TeminFirma WHERE temin_dosya_id = ?',
                [dossierId]
              )
              .catch(() => []),
            sqlExecutor
              .query<{ count: number }>(
                'SELECT COUNT(*) as count FROM DATA_TeminKalem WHERE temin_dosya_id = ?',
                [dossierId]
              )
              .catch(() => [])
          ])

          const row = dosyaRows[0]
          if (!row) return null

          return {
            teminNo: (row.temin_no as string) ?? null,
            konu: (row.konu as string) ?? null,
            tur: String(row.tur || 'mal'),
            birimAdi: (row.birim_adi as string) ?? null,
            secilenFirma: (row.firma_unvani as string) ?? null,
            katilanFirmaSayisi: Number(firmaCountRows[0]?.count || 0),
            malzemeSayisi: Number(kalemCountRows[0]?.count || 0),
            yaklasikMaliyet: Number(row.yaklasik_maliyet || 0),
            butceKodu: (row.butce_kodu as string) ?? null,
            ihaleSekli: (row.ihale_sekli as string) ?? null,
            kdv: row.kdv != null ? String(row.kdv) : null,
            teklifSozlesmeTuru: (row.teklif_sozlesme_turu as string) ?? null,
            tekrarNo: row.tekrar_no != null ? Number(row.tekrar_no) : null,
            durumAsamaId: row.durum_asama_id != null ? Number(row.durum_asama_id) : null
          }
        }
      )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.HOME_LIST_ANNOUNCEMENTS_DATA, (event) =>
    handleSafeMainQuery<HomeAnnouncementsDataDto>(
      event,
      IPC_PROCUREMENT_CHANNELS.HOME_LIST_ANNOUNCEMENTS_DATA,
      async () => {
        const [systemLogs, recentFiles, trashedFiles] = await Promise.all([
          sqlExecutor
            .query<HomeAnnouncementLogRowDto>(
              'SELECT id, title, message, type, created_at FROM LOG_SystemLog ORDER BY created_at DESC LIMIT 50'
            )
            .catch(() => []),
          sqlExecutor
            .query<HomeAnnouncementRecentFileRowDto>(
              `SELECT d.id, d.temin_no, d.konu, d.yaklasik_maliyet, d.durum_asama_id, d.created_at, d.status,
                      f.unvan as firma_adi, b.ad as birim_adi
               FROM DATA_TeminDosyasi d
               LEFT JOIN TANIM_Firma f ON d.firma_id = f.id
               LEFT JOIN TANIM_Birim b ON d.birim_id = b.id
               WHERE d.is_deleted = 0
               ORDER BY d.created_at DESC LIMIT 15`
            )
            .catch(() => []),
          sqlExecutor
            .query<HomeAnnouncementTrashedFileRowDto>(
              `SELECT d.id, d.temin_no, d.konu, d.updated_at
               FROM DATA_TeminDosyasi d
               WHERE d.is_deleted = 1
               ORDER BY d.updated_at DESC LIMIT 10`
            )
            .catch(() => [])
        ])

        return {
          systemLogs: Array.isArray(systemLogs) ? systemLogs : [],
          recentFiles: Array.isArray(recentFiles) ? recentFiles : [],
          trashedFiles: Array.isArray(trashedFiles) ? trashedFiles : []
        }
      }
    )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.HOME_GET_REFERENCE_META, (event) =>
    handleSafeMainQuery<HomeReferenceMetaDto>(
      event,
      IPC_PROCUREMENT_CHANNELS.HOME_GET_REFERENCE_META,
      async () => {
        const [asamalar, roleRows] = await Promise.all([
          sqlExecutor
            .query<Record<string, unknown>>(
              'SELECT * FROM TANIM_Asama WHERE aktif_mi = 1 ORDER BY asama_sira ASC'
            )
            .catch(() => []),
          sqlExecutor
            .query<{ ad_soyad: string; unvan: string | null }>(
              `SELECT p.ad_soyad, p.unvan
               FROM TANIM_Roller r
               LEFT JOIN TANIM_Personel p ON r.varsayilan_personel_id = p.id
               WHERE r.rol_kodu = 'harcama_yetkilisi'
               LIMIT 1`
            )
            .catch(() => [])
        ])

        return {
          asamalar: Array.isArray(asamalar) ? asamalar : [],
          harcamaYetkilisi: roleRows[0] ?? null
        }
      }
    )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.HOME_LIST_PRICE_RESEARCH_TABLE, (event) =>
    handleSafeMainQuery<HomePriceResearchItemDto[]>(
      event,
      IPC_PROCUREMENT_CHANNELS.HOME_LIST_PRICE_RESEARCH_TABLE,
      async () => {
        const { tables, getCols } = await inspectSchema(sqlExecutor)
        if (!tables.has('data_temindosyasi')) {
          return []
        }

        const [
          dosyaCols,
          birimCols,
          firmaCols,
          kalemTeklifCols,
          kalemCols
        ] = await Promise.all([
          getCols('DATA_TeminDosyasi'),
          getCols('TANIM_Birim'),
          getCols('DATA_TeminFirma'),
          getCols('DATA_TeminKalemTeklif'),
          getCols('DATA_TeminKalem')
        ])

        const hasDosyaTeminNo = dosyaCols.has('temin_no')
        const hasDosyaKonu = dosyaCols.has('konu')
        const hasDosyaYm = dosyaCols.has('yaklasik_maliyet')
        const hasDosyaTur = dosyaCols.has('tur')
        const hasDosyaTarih = dosyaCols.has('dosya_acilis_tarihi')
        const hasDosyaNetOdenen = dosyaCols.has('net_odenen')
        const hasDosyaBirimId = dosyaCols.has('birim_id')
        const hasDosyaBirim = dosyaCols.has('birim')
        const hasDosyaHarcamaBirimi = dosyaCols.has('harcama_birimi')
        const hasDosyaFirmaId = dosyaCols.has('firma_id')
        const hasDosyaIsDeleted = dosyaCols.has('is_deleted')

        const hasBirimTable = tables.has('tanim_birim')
        const birimJoin =
          hasBirimTable && hasDosyaBirimId ? 'LEFT JOIN TANIM_Birim b ON d.birim_id = b.id' : ''

        const birimFieldCandidates: string[] = []
        if (hasDosyaBirim) birimFieldCandidates.push("NULLIF(TRIM(d.birim), '')")
        if (hasDosyaHarcamaBirimi) birimFieldCandidates.push("NULLIF(TRIM(d.harcama_birimi), '')")
        if (hasBirimTable && birimCols.has('birim_adi'))
          birimFieldCandidates.push("NULLIF(TRIM(b.birim_adi), '')")
        if (hasBirimTable && birimCols.has('ad'))
          birimFieldCandidates.push("NULLIF(TRIM(b.ad), '')")
        birimFieldCandidates.push("'Genel İdare'")
        const birimSelect = `COALESCE(${birimFieldCandidates.join(', ')})`

        const whereDeleted = hasDosyaIsDeleted ? '(d.is_deleted = 0 OR d.is_deleted IS NULL)' : '1=1'

        const hasFirmaTable = tables.has('data_teminfirma')
        const hasFirmaDosyaId = firmaCols.has('dosya_id')
        const hasFirmaTeminDosyaId = firmaCols.has('temin_dosya_id')
        const hasFirmaTeklifVerdiMi = firmaCols.has('teklif_verdi_mi')
        const hasFirmaTeklifToplami = firmaCols.has('teklif_toplami')
        const hasFirmaTeklifToplamiKurus = firmaCols.has('teklif_toplami_kurus')
        const hasFirmaTeklifDurumu = firmaCols.has('teklif_durumu')
        const hasFirmaKazananMi = firmaCols.has('kazanan_mi')
        const hasFirmaKazandiMi = firmaCols.has('kazandi_mi')
        const hasFirmaFirmaId = firmaCols.has('firma_id')
        const hasFirmaUnvan = firmaCols.has('unvan')

        const hasKalemTeklifSupport =
          tables.has('data_teminkalemteklif') &&
          kalemTeklifCols.has('birim_fiyat') &&
          kalemTeklifCols.has('temin_firma_id')

        const kalemTeklifExistsCond = hasKalemTeklifSupport
          ? 'EXISTS (SELECT 1 FROM DATA_TeminKalemTeklif tkt WHERE tkt.temin_firma_id = tf.id AND tkt.birim_fiyat > 0)'
          : '1=0'

        const kalemTeklifSumExpr = hasKalemTeklifSupport
          ? tables.has('data_teminkalem') &&
            kalemCols.has('miktar') &&
            kalemTeklifCols.has('temin_kalem_id')
            ? '(SELECT SUM(tkt2.birim_fiyat * COALESCE(tk2.miktar, 1)) FROM DATA_TeminKalemTeklif tkt2 LEFT JOIN DATA_TeminKalem tk2 ON tkt2.temin_kalem_id = tk2.id WHERE tkt2.temin_firma_id = tf.id)'
            : '(SELECT SUM(tkt2.birim_fiyat) FROM DATA_TeminKalemTeklif tkt2 WHERE tkt2.temin_firma_id = tf.id)'
          : 'NULL'

        let firmaJoin = ''
        let toplamTeklifExpr = '0 as toplam_teklif_sayisi'
        let gecerliTeklifExpr = '0 as gecerli_teklif_sayisi'
        let enDusukTeklifExpr = 'NULL as en_dusuk_teklif'
        let kazananFirmaExpr = 'NULL as kazanan_firma'
        let kazananTutarExpr = hasDosyaNetOdenen
          ? 'd.net_odenen as kazanan_tutar'
          : 'NULL as kazanan_tutar'

        const hasTanimFirma = tables.has('tanim_firma')

        if (hasFirmaTable) {
          const firmaJoinCond =
            hasFirmaTeminDosyaId && hasFirmaDosyaId
              ? '(tf.temin_dosya_id = d.id OR tf.dosya_id = d.id)'
              : hasFirmaDosyaId
                ? 'tf.dosya_id = d.id'
                : 'tf.temin_dosya_id = d.id'

          firmaJoin = `LEFT JOIN DATA_TeminFirma tf ON ${firmaJoinCond}`
          toplamTeklifExpr = 'COUNT(DISTINCT tf.id) as toplam_teklif_sayisi'

          const validPriceConditions: string[] = []
          if (hasFirmaTeklifDurumu)
            validPriceConditions.push("tf.teklif_durumu IN ('Teklif Verdi', 'Kazandı', 'Elendi')")
          if (hasFirmaTeklifVerdiMi) validPriceConditions.push('tf.teklif_verdi_mi = 1')
          if (hasFirmaTeklifToplamiKurus)
            validPriceConditions.push('COALESCE(tf.teklif_toplami_kurus, 0) > 0')
          if (hasFirmaTeklifToplami) validPriceConditions.push('COALESCE(tf.teklif_toplami, 0) > 0')
          if (hasKalemTeklifSupport) validPriceConditions.push(kalemTeklifExistsCond)

          const validPriceCond =
            validPriceConditions.length > 0 ? `(${validPriceConditions.join(' OR ')})` : '1=0'
          gecerliTeklifExpr = `SUM(CASE WHEN tf.id IS NOT NULL AND ${validPriceCond} THEN 1 ELSE 0 END) as gecerli_teklif_sayisi`

          const enDusukCases: string[] = []
          if (hasFirmaTeklifToplamiKurus) {
            enDusukCases.push(
              'WHEN COALESCE(tf.teklif_toplami_kurus, 0) > 0 THEN ROUND(tf.teklif_toplami_kurus / 100.0, 2)'
            )
          } else if (hasFirmaTeklifToplami) {
            enDusukCases.push('WHEN COALESCE(tf.teklif_toplami, 0) > 0 THEN tf.teklif_toplami')
          }
          if (hasKalemTeklifSupport) {
            enDusukCases.push(`WHEN ${kalemTeklifExistsCond} THEN ${kalemTeklifSumExpr}`)
          }
          enDusukTeklifExpr =
            enDusukCases.length > 0
              ? `MIN(CASE ${enDusukCases.join(' ')} ELSE NULL END) as en_dusuk_teklif`
              : 'NULL as en_dusuk_teklif'

          const subFirmaJoinCond =
            hasFirmaTeminDosyaId && hasFirmaDosyaId
              ? '(tf2.temin_dosya_id = d.id OR tf2.dosya_id = d.id)'
              : hasFirmaDosyaId
                ? 'tf2.dosya_id = d.id'
                : 'tf2.temin_dosya_id = d.id'

          const winnerConds: string[] = []
          if (hasFirmaTeklifDurumu) winnerConds.push("tf2.teklif_durumu = 'Kazandı'")
          if (hasFirmaKazandiMi) winnerConds.push('tf2.kazandi_mi = 1')
          if (hasFirmaKazananMi) winnerConds.push('tf2.kazanan_mi = 1')
          const winnerCond = winnerConds.length > 0 ? `(${winnerConds.join(' OR ')})` : '1=0'

          const tanimFirmaJoin =
            hasTanimFirma && hasFirmaFirmaId
              ? 'LEFT JOIN TANIM_Firma tfn ON tf2.firma_id = tfn.id'
              : ''
          const firmUnvanSelect =
            hasTanimFirma && hasFirmaFirmaId && hasFirmaUnvan
              ? 'COALESCE(tf2.unvan, tfn.unvan)'
              : hasFirmaUnvan
                ? 'tf2.unvan'
                : hasTanimFirma && hasFirmaFirmaId
                  ? 'tfn.unvan'
                  : 'NULL'

          const winnerFirmSubquery =
            winnerConds.length > 0
              ? `(SELECT ${firmUnvanSelect} FROM DATA_TeminFirma tf2 ${tanimFirmaJoin} WHERE ${subFirmaJoinCond} AND ${winnerCond} LIMIT 1)`
              : 'NULL'

          const fallbackWinnerFirm =
            hasTanimFirma && hasDosyaFirmaId
              ? '(SELECT tfn2.unvan FROM TANIM_Firma tfn2 WHERE tfn2.id = d.firma_id LIMIT 1)'
              : 'NULL'

          kazananFirmaExpr = `COALESCE(${winnerFirmSubquery}, ${fallbackWinnerFirm}) as kazanan_firma`

          const winnerTutarSubquery =
            winnerConds.length > 0 && hasFirmaTeklifToplamiKurus
              ? `(SELECT ROUND(tf2.teklif_toplami_kurus / 100.0, 2) FROM DATA_TeminFirma tf2 WHERE ${subFirmaJoinCond} AND ${winnerCond} LIMIT 1)`
              : winnerConds.length > 0 && hasFirmaTeklifToplami
                ? `(SELECT tf2.teklif_toplami FROM DATA_TeminFirma tf2 WHERE ${subFirmaJoinCond} AND ${winnerCond} LIMIT 1)`
                : 'NULL'

          kazananTutarExpr = hasDosyaNetOdenen
            ? `COALESCE(${winnerTutarSubquery}, d.net_odenen) as kazanan_tutar`
            : `${winnerTutarSubquery} as kazanan_tutar`
        } else {
          const fallbackWinnerFirm =
            hasTanimFirma && hasDosyaFirmaId
              ? '(SELECT tfn2.unvan FROM TANIM_Firma tfn2 WHERE tfn2.id = d.firma_id LIMIT 1)'
              : 'NULL'
          kazananFirmaExpr = `${fallbackWinnerFirm} as kazanan_firma`
        }

        const teminNoExpr = hasDosyaTeminNo
          ? "COALESCE(NULLIF(TRIM(d.temin_no), ''), 'DT-' || d.id)"
          : "'DT-' || d.id"
        const konuExpr = hasDosyaKonu
          ? "COALESCE(NULLIF(TRIM(d.konu), ''), 'İsimsiz Doğrudan Temin')"
          : "'İsimsiz Doğrudan Temin'"
        const ymExpr = hasDosyaYm ? 'COALESCE(d.yaklasik_maliyet, 0)' : '0'
        const turExpr = hasDosyaTur ? "COALESCE(d.tur, 'mal')" : "'mal'"
        const tarihExpr = hasDosyaTarih ? 'd.dosya_acilis_tarihi' : 'NULL'

        const rows = await sqlExecutor.query<Record<string, unknown>>(
          `SELECT
             d.id,
             ${teminNoExpr} as temin_no,
             ${konuExpr} as konu,
             ${birimSelect} as birim_adi,
             ${ymExpr} as yaklasik_maliyet,
             ${turExpr} as tur,
             ${tarihExpr} as dosya_acilis_tarihi,
             ${toplamTeklifExpr},
             ${gecerliTeklifExpr},
             ${enDusukTeklifExpr},
             ${kazananFirmaExpr},
             ${kazananTutarExpr}
           FROM DATA_TeminDosyasi d
           ${birimJoin}
           ${firmaJoin}
           WHERE ${whereDeleted}
           GROUP BY d.id
           ORDER BY d.id DESC
           LIMIT 60`
        )

        return rows.map((row) => ({
          id: Number(row.id),
          temin_no: String(row.temin_no || ''),
          konu: String(row.konu || ''),
          birim_adi: String(row.birim_adi || 'Genel İdare'),
          yaklasik_maliyet: Number(row.yaklasik_maliyet) || 0,
          tur: String(row.tur || 'mal'),
          dosya_acilis_tarihi: (row.dosya_acilis_tarihi as string) || undefined,
          toplam_teklif_sayisi: Number(row.toplam_teklif_sayisi) || 0,
          gecerli_teklif_sayisi: Number(row.gecerli_teklif_sayisi) || 0,
          en_dusuk_teklif: row.en_dusuk_teklif != null ? Number(row.en_dusuk_teklif) : null,
          kazanan_firma: (row.kazanan_firma as string) || null,
          kazanan_tutar: row.kazanan_tutar != null ? Number(row.kazanan_tutar) : null
        }))
      }
    )
  )
}
