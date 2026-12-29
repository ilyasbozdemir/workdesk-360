/**
 * Belge bazlı yazdırma ayarları.
 *
 * Amaç: her belge için nüsha, çift/tek yönlü, renk ve yön gibi ayarları veri
 * olarak tutmak; kurum profiline göre (örn. İller Bankası) varsayılanları
 * geçersiz kılabilmek. Kod değil konfigürasyon: yeni belge/profil eklemek
 * için yalnızca bu tabloyu güncellemek yeterli.
 */

export type YazdirmaProfilId = 'varsayilan' | 'iller_bankasi'

export interface BelgeYazdirmaAyari {
  copies: number
  duplex: boolean
  colorMode: 'mono' | 'color'
  paperSize: 'A4' | 'A5'
  orientation: 'portrait' | 'landscape'
}

export interface YazdirmaProfilDef {
  label: string
  description: string
  /** Belge koduna özel geçersiz kılmalar; olmayanlar temel ayarı kullanır. */
  overrides: Record<string, Partial<BelgeYazdirmaAyari>>
}

const TEMEL_YAZDIRMA_AYARI: BelgeYazdirmaAyari = {
  copies: 1,
  duplex: true,
  colorMode: 'mono',
  paperSize: 'A4',
  orientation: 'portrait'
}

export const YAZDIRMA_PROFILLERI: Record<YazdirmaProfilId, YazdirmaProfilDef> = {
  varsayilan: {
    label: 'Varsayılan',
    description: 'Kurum içi standart yazdırma.',
    overrides: {}
  },
  iller_bankasi: {
    label: 'İller Bankası',
    description:
      'İller Bankası formatı: hakediş/ödeme belgeleri iki nüsha, onay belgesi yatay.',
    overrides: {
      'hakedis': { copies: 2 },
      'odeme-emri-belgesi': { copies: 2 },
      'dogrudan-temin-onay-belgesi': { orientation: 'landscape' }
    }
  }
}

export const YAZDIRMA_PROFIL_IDS = Object.keys(YAZDIRMA_PROFILLERI) as YazdirmaProfilId[]

/** Belge kodu + profil için nihai yazdırma ayarını döner. */
export function getBelgeYazdirmaAyari(
  documentCode: string,
  profil: YazdirmaProfilId = 'varsayilan'
): BelgeYazdirmaAyari {
  const def = YAZDIRMA_PROFILLERI[profil] ?? YAZDIRMA_PROFILLERI.varsayilan
  const override = def.overrides[String(documentCode || '').trim()] || {}
  return { ...TEMEL_YAZDIRMA_AYARI, ...override }
}

/** Belge kodu için profil listesini etiketiyle birlikte döner (menü için). */
export function getYazdirmaProfilSecenekleri(documentCode: string): Array<{
  id: YazdirmaProfilId
  label: string
  ayar: BelgeYazdirmaAyari
}> {
  return YAZDIRMA_PROFIL_IDS.map((id) => ({
    id,
    label: YAZDIRMA_PROFILLERI[id].label,
    ayar: getBelgeYazdirmaAyari(documentCode, id)
  }))
}
