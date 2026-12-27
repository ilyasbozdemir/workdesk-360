import {
  IPC_PROCUREMENT_CHANNELS,
  type IpcMainLike,
  type KurulumApplySetupInputDto,
  type KurulumGenelDurumuDto,
  type KurulumSetupStatusDto,
  type KurulumTakipItemDto
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface KurulumIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

export function registerKurulumIpc(deps: KurulumIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.KURULUM_SYNC_AND_FETCH_TAKIP, (event) =>
    handleSafeMainQuery<KurulumGenelDurumuDto>(
      event,
      IPC_PROCUREMENT_CHANNELS.KURULUM_SYNC_AND_FETCH_TAKIP,
      async () => {
        // 1. SYS_KurulumTakip tablosunun varlığını garanti et
        await sqlExecutor.transaction([
          {
            sql: `CREATE TABLE IF NOT EXISTS SYS_KurulumTakip (
              id INTEGER PRIMARY KEY AUTOINCREMENT,
              adim_kodu TEXT NOT NULL UNIQUE,
              adim_adi TEXT NOT NULL,
              tablo_adi TEXT NOT NULL,
              kayit_sayisi INTEGER DEFAULT 0,
              durum TEXT NOT NULL DEFAULT 'bekliyor',
              ozet_bilgi TEXT,
              detay_json TEXT,
              updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`,
            params: []
          }
        ])

        // 2. Settings tablosundan kurulum meta verilerini çek
        const settingsRows = await sqlExecutor.query<{ key: string; value: string }>(
          `SELECT key, value FROM settings WHERE key IN ('is_new_workspace', 'is_initial_setup_completed', 'setup_dismissed')`
        )
        const settingsMap: Record<string, string> = {}
        for (const row of settingsRows) {
          settingsMap[row.key] = row.value
        }

        const isNewWorkspace = settingsMap['is_new_workspace'] === 'true'
        const isSetupCompleted = settingsMap['is_initial_setup_completed'] === 'true'
        const isSetupDismissed = settingsMap['setup_dismissed'] === 'true'

        // 3.1. Kurum Bilgisi (TANIM_Kurum)
        const kurumRows = await sqlExecutor.query<Record<string, unknown>>(
          'SELECT * FROM TANIM_Kurum LIMIT 1'
        )
        const kurumRow = kurumRows[0]
        const kurumAdi = String(kurumRow?.kurum_adi || '').trim()
        const isKurumValid =
          Boolean(kurumAdi) && kurumAdi !== 'Yeni Kurum' && kurumAdi !== 'Bilinmeyen Kurum'

        let kurumOzet = isKurumValid ? kurumAdi : 'Kurum bilgisi henüz girilmedi'
        if (isKurumValid && (kurumRow?.il || kurumRow?.ilce)) {
          kurumOzet += ` (${[kurumRow.il, kurumRow.ilce].filter(Boolean).join('/')})`
        }
        if (kurumRow?.makam_adi) {
          kurumOzet += ` - Makam: ${String(kurumRow.makam_adi)}`
        }

        // 3.2. Birimler (TANIM_Birim)
        const birimlerList = await sqlExecutor.query<{
          id: number
          birim_adi?: string | null
          ad?: string | null
          antet_ek_satir?: string | null
        }>('SELECT id, birim_adi, ad, antet_ek_satir FROM TANIM_Birim')
        const birimSayisi = birimlerList.length
        const birimOzet =
          birimSayisi > 0
            ? `${birimSayisi} Birim (${birimlerList
                .map((b) => b.birim_adi || b.ad)
                .slice(0, 3)
                .join(', ')}${birimSayisi > 3 ? '...' : ''})`
            : 'Henüz harcama birimi eklenmedi'

        // 3.3. Personel Kadrosu (TANIM_Personel)
        const personelList = await sqlExecutor.query<{
          id: number
          ad_soyad?: string | null
          unvan?: string | null
          gorev?: string | null
        }>('SELECT id, ad_soyad, unvan, gorev FROM TANIM_Personel')
        const personelSayisi = personelList.length
        const personelOzet =
          personelSayisi > 0
            ? `${personelSayisi} Personel (${personelList
                .map((p) => p.ad_soyad)
                .slice(0, 3)
                .join(', ')}${personelSayisi > 3 ? '...' : ''})`
            : 'Henüz personel tanımlanmadı'

        // 3.4. Onay Rotası (settings rota_config_*)
        const rotaRows = await sqlExecutor.query<{ value?: string | null }>(
          `SELECT value FROM settings WHERE key LIKE 'rota_config_%' LIMIT 1`
        )
        const hasRotaConfig = Boolean(rotaRows[0]?.value)
        const rotaOzet = hasRotaConfig
          ? 'Varsayılan imza ve onay rotası yapılandırıldı'
          : 'Onay rotası tanımlanmadı'

        // 3.5. Genel Kurulum Durumu
        const genelDurumOzet = isSetupCompleted
          ? 'İlk yapılandırma başarıyla tamamlandı'
          : isSetupDismissed
            ? 'Kurulum daha sonra tamamlanmak üzere ertelendi'
            : 'Kurulum bekleniyor'

        // 4. SYS_KurulumTakip tablosuna güncel durumları yaz / güncelle
        const items: KurulumTakipItemDto[] = [
          {
            adim_kodu: 'kurum',
            adim_adi: 'Kurum & Antet',
            tablo_adi: 'TANIM_Kurum',
            kayit_sayisi: isKurumValid ? 1 : 0,
            durum: isKurumValid ? 'tamamlandi' : 'bekliyor',
            ozet_bilgi: kurumOzet,
            detay_json: isKurumValid ? JSON.stringify(kurumRow) : null
          },
          {
            adim_kodu: 'birimler',
            adim_adi: 'Harcama Birimleri',
            tablo_adi: 'TANIM_Birim',
            kayit_sayisi: birimSayisi,
            durum: birimSayisi > 0 ? 'tamamlandi' : 'bekliyor',
            ozet_bilgi: birimOzet,
            detay_json: birimSayisi > 0 ? JSON.stringify(birimlerList.slice(0, 10)) : null
          },
          {
            adim_kodu: 'personeller',
            adim_adi: 'Personel Kadrosu',
            tablo_adi: 'TANIM_Personel',
            kayit_sayisi: personelSayisi,
            durum: personelSayisi > 0 ? 'tamamlandi' : 'bekliyor',
            ozet_bilgi: personelOzet,
            detay_json: personelSayisi > 0 ? JSON.stringify(personelList.slice(0, 10)) : null
          },
          {
            adim_kodu: 'rota',
            adim_adi: 'Varsayılan Onay Rotası',
            tablo_adi: 'settings (rota)',
            kayit_sayisi: hasRotaConfig ? 1 : 0,
            durum: hasRotaConfig ? 'tamamlandi' : 'bekliyor',
            ozet_bilgi: rotaOzet,
            detay_json: null
          },
          {
            adim_kodu: 'tamamlandi',
            adim_adi: 'Genel Kurulum Durumu',
            tablo_adi: 'settings',
            kayit_sayisi: isSetupCompleted ? 1 : 0,
            durum: isSetupCompleted ? 'tamamlandi' : isSetupDismissed ? 'atlandi' : 'bekliyor',
            ozet_bilgi: genelDurumOzet,
            detay_json: null
          }
        ]

        await sqlExecutor.transaction(
          items.map((item) => ({
            sql: `INSERT INTO SYS_KurulumTakip (adim_kodu, adim_adi, tablo_adi, kayit_sayisi, durum, ozet_bilgi, detay_json, updated_at)
                  VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
                  ON CONFLICT(adim_kodu) DO UPDATE SET
                    kayit_sayisi = excluded.kayit_sayisi,
                    durum = excluded.durum,
                    ozet_bilgi = excluded.ozet_bilgi,
                    detay_json = excluded.detay_json,
                    updated_at = CURRENT_TIMESTAMP`,
            params: [
              item.adim_kodu,
              item.adim_adi,
              item.tablo_adi,
              item.kayit_sayisi,
              item.durum,
              item.ozet_bilgi,
              item.detay_json ?? null
            ]
          }))
        )

        return {
          isNewWorkspace,
          isSetupCompleted,
          isSetupDismissed,
          items
        }
      }
    )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.KURULUM_DISMISS, (event) =>
    handleSafeMainQuery<{ dismissed: boolean }>(
      event,
      IPC_PROCUREMENT_CHANNELS.KURULUM_DISMISS,
      async () => {
        await sqlExecutor.transaction([
          {
            sql: 'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
            params: ['setup_dismissed', 'true']
          },
          {
            sql: `UPDATE SYS_KurulumTakip
                  SET durum = 'atlandi', ozet_bilgi = 'Kullanıcı tarafından ertelendi', updated_at = CURRENT_TIMESTAMP
                  WHERE adim_kodu = 'tamamlandi'`,
            params: []
          }
        ])
        return { dismissed: true }
      }
    )
  )

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.KURULUM_COMPLETE, (event) =>
    handleSafeMainQuery<{ completed: boolean }>(
      event,
      IPC_PROCUREMENT_CHANNELS.KURULUM_COMPLETE,
      async () => {
        const completedAt = new Date().toISOString()
        await sqlExecutor.transaction([
          {
            sql: 'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
            params: ['is_new_workspace', 'false']
          },
          {
            sql: 'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
            params: ['is_initial_setup_completed', 'true']
          },
          {
            sql: 'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
            params: ['setup_dismissed', 'true']
          },
          {
            sql: 'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
            params: ['setup_completed_at', completedAt]
          },
          {
            sql: `UPDATE SYS_KurulumTakip
                  SET durum = 'tamamlandi', ozet_bilgi = 'Kurulum başarıyla tamamlandı', updated_at = CURRENT_TIMESTAMP
                  WHERE adim_kodu = 'tamamlandi'`,
            params: []
          }
        ])
        return { completed: true }
      }
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.KURULUM_CHECK_SETUP_STATUS,
    (event, input?: { sessionDismissed?: boolean }) =>
      handleSafeMainQuery<KurulumSetupStatusDto>(
        event,
        IPC_PROCUREMENT_CHANNELS.KURULUM_CHECK_SETUP_STATUS,
        async () => {
          const settingsRows = await sqlExecutor.query<{ key: string; value: string }>(
            `SELECT key, value FROM settings WHERE key IN ('is_initial_setup_completed', 'setup_dismissed', 'is_new_workspace')`
          )
          const settingsMap: Record<string, string> = {}
          for (const row of settingsRows) {
            settingsMap[row.key] = row.value
          }

          const isCompleted = settingsMap['is_initial_setup_completed'] === 'true'
          const isDismissed = settingsMap['setup_dismissed'] === 'true'
          const isNewWorkspace = settingsMap['is_new_workspace'] === 'true'

          if (isCompleted || isDismissed || input?.sessionDismissed) {
            return {
              isCompleted,
              isDismissed,
              isNewWorkspace,
              dosyaCount: 0,
              birimCount: 0,
              personelCount: 0,
              kurumAdi: '',
              hasExistingData: false,
              sealedAsExisting: false
            }
          }

          const dataRows = await sqlExecutor.query<{
            dosyaCount?: number
            birimCount?: number
            personelCount?: number
            kurumAdi?: string | null
          }>(
            `SELECT
              (SELECT COUNT(*) FROM DATA_TeminDosyasi) as dosyaCount,
              (SELECT COUNT(*) FROM TANIM_Birim) as birimCount,
              (SELECT COUNT(*) FROM TANIM_Personel) as personelCount,
              (SELECT kurum_adi FROM TANIM_Kurum LIMIT 1) as kurumAdi`
          )
          const row = dataRows[0] ?? {}
          const dosyaCount = Number(row.dosyaCount ?? 0)
          const birimCount = Number(row.birimCount ?? 0)
          const personelCount = Number(row.personelCount ?? 0)
          const kurumAdi = String(row.kurumAdi || '').trim()
          const isBareKurum =
            !kurumAdi || kurumAdi === 'Yeni Kurum' || kurumAdi === 'Bilinmeyen Kurum'

          const hasExistingData =
            dosyaCount > 0 ||
            (!isNewWorkspace && (birimCount > 0 || personelCount > 0 || !isBareKurum))

          let sealedAsExisting = false
          if (hasExistingData) {
            await sqlExecutor.transaction([
              {
                sql: 'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
                params: ['is_new_workspace', 'false']
              },
              {
                sql: 'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
                params: ['is_initial_setup_completed', 'true']
              },
              {
                sql: 'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
                params: ['setup_dismissed', 'true']
              }
            ])
            sealedAsExisting = true
          }

          return {
            isCompleted,
            isDismissed,
            isNewWorkspace,
            dosyaCount,
            birimCount,
            personelCount,
            kurumAdi,
            hasExistingData,
            sealedAsExisting
          }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.KURULUM_APPLY_SETUP,
    (event, input: KurulumApplySetupInputDto) =>
      handleSafeMainQuery<{ applied: boolean }>(
        event,
        IPC_PROCUREMENT_CHANNELS.KURULUM_APPLY_SETUP,
        async () => {
          const { kurum, birimler = [], personeller = [] } = input
          const statements: { sql: string; params: unknown[] }[] = []

          // 1. TANIM_Kurum Güncelle / Ekle
          const existingKurum = await sqlExecutor.query<{ id: number }>(
            'SELECT id FROM TANIM_Kurum LIMIT 1'
          )
          if (existingKurum.length > 0) {
            statements.push({
              sql: `UPDATE TANIM_Kurum SET
                kurum_adi = ?,
                ust_kurum_adi = ?,
                il = ?,
                ilce = ?,
                makam_adi = ?,
                detsis_kodu = ?,
                harcama_birim_adi = ?,
                updated_at = CURRENT_TIMESTAMP
               WHERE id = ?`,
              params: [
                kurum.kurumAdi,
                kurum.ustKurumAdi,
                kurum.il,
                kurum.ilce,
                kurum.makamAdi,
                kurum.detsisNo,
                kurum.harcamaBirimAdi,
                existingKurum[0].id
              ]
            })
          } else {
            statements.push({
              sql: `INSERT INTO TANIM_Kurum (
                kurum_adi, ust_kurum_adi, il, ilce, makam_adi, detsis_kodu, harcama_birim_adi
              ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
              params: [
                kurum.kurumAdi,
                kurum.ustKurumAdi,
                kurum.il,
                kurum.ilce,
                kurum.makamAdi,
                kurum.detsisNo,
                kurum.harcamaBirimAdi
              ]
            })
          }

          // 2. Birimleri TANIM_Birim'e Ekle (tekrar etmeden)
          const existingBirimler = await sqlExecutor.query<{
            birim_adi?: string | null
            ad?: string | null
          }>('SELECT birim_adi, ad FROM TANIM_Birim')
          const birimSet = new Set<string>()
          for (const row of existingBirimler) {
            if (row.birim_adi) birimSet.add(row.birim_adi)
            if (row.ad) birimSet.add(row.ad)
          }

          for (const b of birimler) {
            if (!b.birimAdi || birimSet.has(b.birimAdi)) continue
            birimSet.add(b.birimAdi)
            statements.push({
              sql: `INSERT INTO TANIM_Birim (birim_adi, ad, antet_ek_satir, sunum_makami, aktif_mi)
                    VALUES (?, ?, ?, ?, 1)`,
              params: [
                b.birimAdi,
                b.birimAdi,
                b.antetEkSatir || b.birimAdi,
                b.sunumMakami || 'BAŞKANLIK MAKAMINA'
              ]
            })
          }

          // 3. Personelleri TANIM_Personel'e Ekle (tekrar etmeden)
          const existingPersonel = await sqlExecutor.query<{ ad_soyad?: string | null }>(
            'SELECT ad_soyad FROM TANIM_Personel'
          )
          const personelSet = new Set<string>()
          for (const row of existingPersonel) {
            if (row.ad_soyad) personelSet.add(row.ad_soyad)
          }

          for (const p of personeller) {
            if (!p.adSoyad || personelSet.has(p.adSoyad)) continue
            personelSet.add(p.adSoyad)
            statements.push({
              sql: `INSERT INTO TANIM_Personel (ad_soyad, unvan, gorev, birim, aktif_mi)
                    VALUES (?, ?, ?, ?, 1)`,
              params: [p.adSoyad, p.unvan, p.gorev, p.birim]
            })
          }

          await sqlExecutor.transaction(statements)
          return { applied: true }
        }
      )
  )
}
