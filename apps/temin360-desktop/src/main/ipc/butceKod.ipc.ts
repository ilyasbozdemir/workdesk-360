import {
  IPC_PROCUREMENT_CHANNELS,
  type ButceKodDto,
  type ButceKodInputDto,
  type ButceKodMutationResult,
  type ButceKodUpdateInputDto,
  type IpcMainLike
} from '@temin360/direct-procurement-core'
import type { MainSqlExecutor } from '../infrastructure/MainSqlExecutor'

export interface ButceKodIpcDeps {
  targetIpc: IpcMainLike
  sqlExecutor: MainSqlExecutor
  handleSafeMainQuery: <T>(
    event: unknown,
    channel: string,
    fn: () => Promise<T>
  ) => Promise<any>
}

interface ParsedButceKod {
  duzey_1: string | null
  duzey_2: string | null
  duzey_3: string | null
  duzey_4: string | null
  duzey: number
}

function parseButceKod(kod: string): ParsedButceKod {
  const clean = kod.trim()
  if (!clean) {
    return { duzey_1: null, duzey_2: null, duzey_3: null, duzey_4: null, duzey: 1 }
  }

  const parts = clean.split('.').filter(Boolean)

  if (parts.length >= 4) {
    return {
      duzey_1: parts[0],
      duzey_2: `${parts[0]}.${parts[1]}`,
      duzey_3: `${parts[0]}.${parts[1]}.${parts[2]}`,
      duzey_4: `${parts[0]}.${parts[1]}.${parts[2]}.${parts[3]}`,
      duzey: 4
    }
  }
  if (parts.length === 3) {
    return {
      duzey_1: parts[0],
      duzey_2: `${parts[0]}.${parts[1]}`,
      duzey_3: `${parts[0]}.${parts[1]}.${parts[2]}`,
      duzey_4: null,
      duzey: 3
    }
  }
  if (parts.length === 2) {
    return {
      duzey_1: parts[0],
      duzey_2: `${parts[0]}.${parts[1]}`,
      duzey_3: null,
      duzey_4: null,
      duzey: 2
    }
  }
  return {
    duzey_1: parts[0] || clean,
    duzey_2: null,
    duzey_3: null,
    duzey_4: null,
    duzey: 1
  }
}

const CREATE_TABLE_SQL = `CREATE TABLE IF NOT EXISTS TANIM_ButceKod (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kod TEXT UNIQUE NOT NULL,
  duzey_1 TEXT,
  duzey_2 TEXT,
  duzey_3 TEXT,
  duzey_4 TEXT,
  duzey INTEGER DEFAULT 4,
  hesap_kodu TEXT,
  hesap_adi TEXT NOT NULL,
  butce_turu TEXT DEFAULT 'Mal Alımı',
  aciklama TEXT,
  aktif_mi INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
)`

const INITIAL_BUTCE_KOD_RECORDS: ReadonlyArray<Omit<ButceKodDto, 'id'>> = [
  {
    kod: '03',
    duzey_1: '03',
    duzey_2: null,
    duzey_3: null,
    duzey_4: null,
    duzey: 1,
    hesap_kodu: '03',
    hesap_adi: 'Mal ve Hizmet Alım Giderleri',
    butce_turu: 'Genel',
    aciklama: 'Mal ve hizmet alımları ana grubu',
    aktif_mi: 1
  },
  {
    kod: '06',
    duzey_1: '06',
    duzey_2: null,
    duzey_3: null,
    duzey_4: null,
    duzey: 1,
    hesap_kodu: '06',
    hesap_adi: 'Sermaye Giderleri',
    butce_turu: 'Yapım İşi',
    aciklama: 'Yatırım ve gayrimenkul harcamaları',
    aktif_mi: 1
  },
  {
    kod: '03.2',
    duzey_1: '03',
    duzey_2: '03.2',
    duzey_3: null,
    duzey_4: null,
    duzey: 2,
    hesap_kodu: '03.2',
    hesap_adi: 'Tüketime Yönelik Mal ve Malzeme Alımları',
    butce_turu: 'Mal Alımı',
    aciklama: 'Kırtasiye, enerji, su, temizlik sarfları',
    aktif_mi: 1
  },
  {
    kod: '03.5',
    duzey_1: '03',
    duzey_2: '03.5',
    duzey_3: null,
    duzey_4: null,
    duzey: 2,
    hesap_kodu: '03.5',
    hesap_adi: 'Hizmet Alımları',
    butce_turu: 'Hizmet Alımı',
    aciklama: 'Bakım-onarım, haberleşme, kiralama',
    aktif_mi: 1
  },
  {
    kod: '03.7',
    duzey_1: '03',
    duzey_2: '03.7',
    duzey_3: null,
    duzey_4: null,
    duzey: 2,
    hesap_kodu: '03.7',
    hesap_adi: 'Menkul Mal, Gayrimaddi Hak Alım, Bakım ve Onarım',
    butce_turu: 'Mal Alımı',
    aciklama: 'Büro mobilyası, bilgisayar, donanım',
    aktif_mi: 1
  },
  {
    kod: '03.2.1.01',
    duzey_1: '03',
    duzey_2: '03.2',
    duzey_3: '03.2.1',
    duzey_4: '03.2.1.01',
    duzey: 4,
    hesap_kodu: '630.03.02.01.01',
    hesap_adi: 'Kırtasiye Alımları',
    butce_turu: 'Mal Alımı',
    aciklama: 'Kağıt, kalem, toner, sarf malzemeleri',
    aktif_mi: 1
  },
  {
    kod: '03.2.1.02',
    duzey_1: '03',
    duzey_2: '03.2',
    duzey_3: '03.2.1',
    duzey_4: '03.2.1.02',
    duzey: 4,
    hesap_kodu: '630.03.02.01.02',
    hesap_adi: 'Büro Malzemesi Alımları',
    butce_turu: 'Mal Alımı',
    aciklama: 'Hesap makinesi, zımba, dosya klasörleri',
    aktif_mi: 1
  },
  {
    kod: '03.2.1.05',
    duzey_1: '03',
    duzey_2: '03.2',
    duzey_3: '03.2.1',
    duzey_4: '03.2.1.05',
    duzey: 4,
    hesap_kodu: '630.03.02.01.05',
    hesap_adi: 'Baskı ve Cilt Giderleri',
    butce_turu: 'Hizmet Alımı',
    aciklama: 'Kitap, broşür, dergi basımı ve ciltleme',
    aktif_mi: 1
  },
  {
    kod: '03.2.2.01',
    duzey_1: '03',
    duzey_2: '03.2',
    duzey_3: '03.2.2',
    duzey_4: '03.2.2.01',
    duzey: 4,
    hesap_kodu: '630.03.02.02.01',
    hesap_adi: 'Su Alımları',
    butce_turu: 'Mal Alımı',
    aciklama: 'Damacana su, içme suyu ve şebeke suyu',
    aktif_mi: 1
  },
  {
    kod: '03.2.2.02',
    duzey_1: '03',
    duzey_2: '03.2',
    duzey_3: '03.2.2',
    duzey_4: '03.2.2.02',
    duzey: 4,
    hesap_kodu: '630.03.02.02.02',
    hesap_adi: 'Temizlik Malzemesi Alımları',
    butce_turu: 'Mal Alımı',
    aciklama: 'Deterjan, dezenfektan ve temizlik sarfları',
    aktif_mi: 1
  },
  {
    kod: '03.2.3.01',
    duzey_1: '03',
    duzey_2: '03.2',
    duzey_3: '03.2.3',
    duzey_4: '03.2.3.01',
    duzey: 4,
    hesap_kodu: '630.03.02.03.01',
    hesap_adi: 'Akaryakıt ve Yağ Alımları',
    butce_turu: 'Mal Alımı',
    aciklama: 'Hizmet araçları benzin, motorin, yağ alımları',
    aktif_mi: 1
  },
  {
    kod: '03.2.3.02',
    duzey_1: '03',
    duzey_2: '03.2',
    duzey_3: '03.2.3',
    duzey_4: '03.2.3.02',
    duzey: 4,
    hesap_kodu: '630.03.02.03.02',
    hesap_adi: 'Elektrik Alımları',
    butce_turu: 'Mal Alımı',
    aciklama: 'Bina ve tesis elektrik tüketim bedelleri',
    aktif_mi: 1
  },
  {
    kod: '03.2.3.03',
    duzey_1: '03',
    duzey_2: '03.2',
    duzey_3: '03.2.3',
    duzey_4: '03.2.3.03',
    duzey: 4,
    hesap_kodu: '630.03.02.03.03',
    hesap_adi: 'Doğalgaz Alımları',
    butce_turu: 'Mal Alımı',
    aciklama: 'Isınma ve mutfak doğalgaz giderleri',
    aktif_mi: 1
  },
  {
    kod: '03.2.5.01',
    duzey_1: '03',
    duzey_2: '03.2',
    duzey_3: '03.2.5',
    duzey_4: '03.2.5.01',
    duzey: 4,
    hesap_kodu: '630.03.02.05.01',
    hesap_adi: 'Giyecek Alımları',
    butce_turu: 'Mal Alımı',
    aciklama: 'İş kıyafeti, koruyucu giysi ve ayakkabı alımları',
    aktif_mi: 1
  },
  {
    kod: '03.5.1.01',
    duzey_1: '03',
    duzey_2: '03.5',
    duzey_3: '03.5.1',
    duzey_4: '03.5.1.01',
    duzey: 4,
    hesap_kodu: '630.03.05.01.01',
    hesap_adi: 'Posta ve Telgraf Giderleri',
    butce_turu: 'Hizmet Alımı',
    aciklama: 'Resmi posta, tebligat ve kargo gönderileri',
    aktif_mi: 1
  },
  {
    kod: '03.5.1.04',
    duzey_1: '03',
    duzey_2: '03.5',
    duzey_3: '03.5.1',
    duzey_4: '03.5.1.04',
    duzey: 4,
    hesap_kodu: '630.03.05.01.04',
    hesap_adi: 'İnternet Erişim Giderleri',
    butce_turu: 'Hizmet Alımı',
    aciklama: 'Kurumsal internet ve veri hattı abonelikleri',
    aktif_mi: 1
  },
  {
    kod: '03.5.2.01',
    duzey_1: '03',
    duzey_2: '03.5',
    duzey_3: '03.5.2',
    duzey_4: '03.5.2.01',
    duzey: 4,
    hesap_kodu: '630.03.05.02.01',
    hesap_adi: 'Hizmet Binası Bakım ve Onarım Giderleri',
    butce_turu: 'Hizmet Alımı',
    aciklama: 'Boya, tadilat ve bina küçük onarım hizmetleri',
    aktif_mi: 1
  },
  {
    kod: '03.5.2.02',
    duzey_1: '03',
    duzey_2: '03.5',
    duzey_3: '03.5.2',
    duzey_4: '03.5.2.02',
    duzey: 4,
    hesap_kodu: '630.03.05.02.02',
    hesap_adi: 'Taşıt Bakım ve Onarım Giderleri',
    butce_turu: 'Hizmet Alımı',
    aciklama: 'Araç periyodik bakım, yedek parça ve işçilik',
    aktif_mi: 1
  },
  {
    kod: '03.5.2.03',
    duzey_1: '03',
    duzey_2: '03.5',
    duzey_3: '03.5.2',
    duzey_4: '03.5.2.03',
    duzey: 4,
    hesap_kodu: '630.03.05.02.03',
    hesap_adi: 'İş Makinesi Bakım ve Onarımı',
    butce_turu: 'Hizmet Alımı',
    aciklama: 'İş makinesi yedek parça ve tamir işleri',
    aktif_mi: 1
  },
  {
    kod: '03.5.2.90',
    duzey_1: '03',
    duzey_2: '03.5',
    duzey_3: '03.5.2',
    duzey_4: '03.5.2.90',
    duzey: 4,
    hesap_kodu: '630.03.05.02.90',
    hesap_adi: 'Diğer Bakım ve Onarım Giderleri',
    butce_turu: 'Hizmet Alımı',
    aciklama: 'Çeşitli makine ve tesisat onarımları',
    aktif_mi: 1
  },
  {
    kod: '03.5.4.01',
    duzey_1: '03',
    duzey_2: '03.5',
    duzey_3: '03.5.4',
    duzey_4: '03.5.4.01',
    duzey: 4,
    hesap_kodu: '630.03.05.04.01',
    hesap_adi: 'İlan ve Reklam Giderleri',
    butce_turu: 'Hizmet Alımı',
    aciklama: 'Basın ilan ve duyuru giderleri',
    aktif_mi: 1
  },
  {
    kod: '03.5.4.02',
    duzey_1: '03',
    duzey_2: '03.5',
    duzey_3: '03.5.4',
    duzey_4: '03.5.4.02',
    duzey: 4,
    hesap_kodu: '630.03.05.04.02',
    hesap_adi: 'Sigorta Giderleri',
    butce_turu: 'Hizmet Alımı',
    aciklama: 'Kasko, trafik ve yangın sigorta poliçeleri',
    aktif_mi: 1
  },
  {
    kod: '03.5.5.01',
    duzey_1: '03',
    duzey_2: '03.5',
    duzey_3: '03.5.5',
    duzey_4: '03.5.5.01',
    duzey: 4,
    hesap_kodu: '630.03.05.05.01',
    hesap_adi: 'Taşıt Kiralama Giderleri',
    butce_turu: 'Hizmet Alımı',
    aciklama: 'Hizmet aracı ve minibüs kiralamaları',
    aktif_mi: 1
  },
  {
    kod: '03.7.1.01',
    duzey_1: '03',
    duzey_2: '03.7',
    duzey_3: '03.7.1',
    duzey_4: '03.7.1.01',
    duzey: 4,
    hesap_kodu: '630.03.07.01.01',
    hesap_adi: 'Büro ve İşyeri Mal ve Malzeme Alımları',
    butce_turu: 'Mal Alımı',
    aciklama: 'Masa, sandalye, klima, perde ve ofis donanımları',
    aktif_mi: 1
  },
  {
    kod: '03.7.2.01',
    duzey_1: '03',
    duzey_2: '03.7',
    duzey_3: '03.7.2',
    duzey_4: '03.7.2.01',
    duzey: 4,
    hesap_kodu: '630.03.07.02.01',
    hesap_adi: 'Bilgisayar ve Donanım Alımları',
    butce_turu: 'Mal Alımı',
    aciklama: 'PC, dizüstü, monitör, yazıcı, sunucu alımları',
    aktif_mi: 1
  },
  {
    kod: '03.7.2.02',
    duzey_1: '03',
    duzey_2: '03.7',
    duzey_3: '03.7.2',
    duzey_4: '03.7.2.02',
    duzey: 4,
    hesap_kodu: '630.03.07.02.02',
    hesap_adi: 'Yazılım ve Lisans Alımları',
    butce_turu: 'Hizmet Alımı',
    aciklama: 'Yazılım lisans ve güncelleme alımları',
    aktif_mi: 1
  },
  {
    kod: '06.1.1.01',
    duzey_1: '06',
    duzey_2: '06.1',
    duzey_3: '06.1.1',
    duzey_4: '06.1.1.01',
    duzey: 4,
    hesap_kodu: '630.06.01.01.01',
    hesap_adi: 'Hizmet Binası Yapım Giderleri',
    butce_turu: 'Yapım İşi',
    aciklama: 'Yeni hizmet binası ve tesis inşaat yapımı',
    aktif_mi: 1
  },
  {
    kod: '06.5.1.01',
    duzey_1: '06',
    duzey_2: '06.5',
    duzey_3: '06.5.1',
    duzey_4: '06.5.1.01',
    duzey: 4,
    hesap_kodu: '630.06.05.01.01',
    hesap_adi: 'Müşavirlik ve Danışmanlık Giderleri',
    butce_turu: 'Danışmanlık',
    aciklama: 'Proje, etüt, kontrollük danışmanlık hizmetleri',
    aktif_mi: 1
  }
]

const SEED_INSERT_SQL = `INSERT OR IGNORE INTO TANIM_ButceKod
  (kod, duzey_1, duzey_2, duzey_3, duzey_4, duzey, hesap_kodu, hesap_adi, butce_turu, aciklama, aktif_mi)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`

async function ensureTableExists(sqlExecutor: MainSqlExecutor): Promise<void> {
  await sqlExecutor.transaction([{ sql: CREATE_TABLE_SQL }])
}

export function registerButceKodIpc(deps: ButceKodIpcDeps): void {
  const { targetIpc, sqlExecutor, handleSafeMainQuery } = deps

  targetIpc.handle(IPC_PROCUREMENT_CHANNELS.BUTCEKOD_LIST, (event) =>
    handleSafeMainQuery<ButceKodDto[]>(
      event,
      IPC_PROCUREMENT_CHANNELS.BUTCEKOD_LIST,
      async () => {
        await ensureTableExists(sqlExecutor)
        const existing = await sqlExecutor.query<ButceKodDto>(
          'SELECT * FROM TANIM_ButceKod ORDER BY kod ASC'
        )
        if (existing.length > 0) {
          return existing
        }

        await sqlExecutor.transaction(
          INITIAL_BUTCE_KOD_RECORDS.map((rec) => ({
            sql: SEED_INSERT_SQL,
            params: [
              rec.kod,
              rec.duzey_1,
              rec.duzey_2,
              rec.duzey_3,
              rec.duzey_4,
              rec.duzey,
              rec.hesap_kodu,
              rec.hesap_adi,
              rec.butce_turu,
              rec.aciklama,
              rec.aktif_mi
            ]
          }))
        )

        return await sqlExecutor.query<ButceKodDto>(
          'SELECT * FROM TANIM_ButceKod ORDER BY kod ASC'
        )
      }
    )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.BUTCEKOD_CREATE,
    (event, input: ButceKodInputDto) =>
      handleSafeMainQuery<ButceKodMutationResult>(
        event,
        IPC_PROCUREMENT_CHANNELS.BUTCEKOD_CREATE,
        async () => {
          await ensureTableExists(sqlExecutor)
          const kod = String(input?.kod ?? '').trim()
          const hesapAdi = String(input?.hesap_adi ?? '').trim()
          if (!kod || !hesapAdi) {
            throw new Error('Bütçe Kodu ve Hesap Adı alanları zorunludur.')
          }

          const dup = await sqlExecutor.query<{ id: number }>(
            'SELECT id FROM TANIM_ButceKod WHERE kod = ? LIMIT 1',
            [kod]
          )
          if (dup.length > 0) {
            throw new Error(`"${kod}" bütçe kodu zaten kayıtlı.`)
          }

          const parsed = parseButceKod(kod)
          const params = [
            kod,
            input?.duzey_1 ?? parsed.duzey_1,
            input?.duzey_2 ?? parsed.duzey_2,
            input?.duzey_3 ?? parsed.duzey_3,
            input?.duzey_4 ?? parsed.duzey_4,
            input?.duzey ?? parsed.duzey,
            String(input?.hesap_kodu ?? '').trim() || kod,
            hesapAdi,
            input?.butce_turu || 'Mal Alımı',
            String(input?.aciklama ?? '').trim(),
            input?.aktif_mi ?? 1
          ]

          await sqlExecutor.transaction([
            {
              sql: `INSERT INTO TANIM_ButceKod
                (kod, duzey_1, duzey_2, duzey_3, duzey_4, duzey, hesap_kodu, hesap_adi, butce_turu, aciklama, aktif_mi)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              params
            }
          ])

          const created = await sqlExecutor.query<{ id: number }>(
            'SELECT id FROM TANIM_ButceKod WHERE kod = ? LIMIT 1',
            [kod]
          )
          return { id: Number(created[0]?.id ?? 0) }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.BUTCEKOD_UPDATE,
    (event, input: ButceKodUpdateInputDto) =>
      handleSafeMainQuery<ButceKodMutationResult>(
        event,
        IPC_PROCUREMENT_CHANNELS.BUTCEKOD_UPDATE,
        async () => {
          await ensureTableExists(sqlExecutor)
          const id = Number(input?.id ?? 0)
          if (!Number.isInteger(id) || id <= 0) {
            throw new Error('Geçersiz bütçe kodu kimliği.')
          }
          const kod = String(input?.kod ?? '').trim()
          const hesapAdi = String(input?.hesap_adi ?? '').trim()
          if (!kod || !hesapAdi) {
            throw new Error('Bütçe Kodu ve Hesap Adı alanları zorunludur.')
          }

          const dup = await sqlExecutor.query<{ id: number }>(
            'SELECT id FROM TANIM_ButceKod WHERE kod = ? AND id != ? LIMIT 1',
            [kod, id]
          )
          if (dup.length > 0) {
            throw new Error(`"${kod}" bütçe kodu başka bir kayıtta kullanılıyor.`)
          }

          const parsed = parseButceKod(kod)
          const params = [
            kod,
            input?.duzey_1 ?? parsed.duzey_1,
            input?.duzey_2 ?? parsed.duzey_2,
            input?.duzey_3 ?? parsed.duzey_3,
            input?.duzey_4 ?? parsed.duzey_4,
            input?.duzey ?? parsed.duzey,
            String(input?.hesap_kodu ?? '').trim() || kod,
            hesapAdi,
            input?.butce_turu || 'Mal Alımı',
            String(input?.aciklama ?? '').trim(),
            input?.aktif_mi ?? 1,
            id
          ]

          await sqlExecutor.transaction([
            {
              sql: `UPDATE TANIM_ButceKod SET
                kod = ?,
                duzey_1 = ?,
                duzey_2 = ?,
                duzey_3 = ?,
                duzey_4 = ?,
                duzey = ?,
                hesap_kodu = ?,
                hesap_adi = ?,
                butce_turu = ?,
                aciklama = ?,
                aktif_mi = ?,
                updated_at = CURRENT_TIMESTAMP
                WHERE id = ?`,
              params
            }
          ])

          return { id }
        }
      )
  )

  targetIpc.handle(
    IPC_PROCUREMENT_CHANNELS.BUTCEKOD_DELETE,
    (event, params: { id: number }) =>
      handleSafeMainQuery<ButceKodMutationResult>(
        event,
        IPC_PROCUREMENT_CHANNELS.BUTCEKOD_DELETE,
        async () => {
          await ensureTableExists(sqlExecutor)
          const id = Number(params?.id ?? 0)
          if (!Number.isInteger(id) || id <= 0) {
            throw new Error('Geçersiz bütçe kodu kimliği.')
          }
          await sqlExecutor.transaction([
            {
              sql: 'DELETE FROM TANIM_ButceKod WHERE id = ?',
              params: [id]
            }
          ])
          return { id }
        }
      )
  )
}
