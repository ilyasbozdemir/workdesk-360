import fs from 'fs'
import path from 'path'
import { app } from 'electron'
import { LocalSecretVault, localSecretVault } from '../security/localSecretVault'

function getVaultForDir(dirOverride?: string): LocalSecretVault {
  return dirOverride ? new LocalSecretVault(dirOverride) : localSecretVault
}

/**
 * PC'ye özel (cihaz lokal) profil bilgileri.
 *
 * Sorun: "Giriş ve Yönetici Bilgileri" alanlarındaki görüntü kimliği
 * (yönetici adı/unvan, EKAP girişleri) çalışma dosyasının (.temin) içindeki
 * `settings` tablosunda saklanıyordu. Dosya Google Drive / Ağ Paylaşımı ile
 * cihazlar arasında gezince X PC'de yazılan ad Y PC'yi, Y'de yazılan ad X'i
 * eziyordu (karışma).
 *
 * Çözüm: Bu alanlar dosya DIŞINDA, Electron userData klasöründe
 * `local-profile.json` olarak yalnızca bu bilgisayarda saklanır. Dosya
 * hangi cihazda açılırsa açılsın profil adı o cihazın kendi adını gösterir.
 * Parola değişikliği denetim kaydı da işlem anındaki lokal adı yazar
 * (bkz. dbAuthHandlers.savePasswordToHistory) — böylece "işlem yapınca"
 * kaydın kimin/ hangi PC'nin adı olduğu karışmaz.
 *
 * Kapsam dışı: adminUsername/adminPassword kimlik doğrulama çekirdeğidir
 * ve bilinçli olarak çalışma dosyasında kalır (cihaz eşleştirme modeli
 * pcPass_<user>_<hostname> üzerine kurulu; bkz. dbAuthHandlers).
 */
export const LOCAL_PROFILE_KEYS = [
  'adminName',
  'adminTitle',
  'ekapUsername',
  'ekapPassword',
  'useDesktopUserAsDefault',
  'themeLightVars',
  'themeDarkVars'
] as const

export type LocalProfileKey = (typeof LOCAL_PROFILE_KEYS)[number]
export type LocalProfile = Partial<Record<LocalProfileKey, string>>

/**
 * Boş string ('') değerinin anlamlı bir kullanıcı tercihi olduğu lokal anahtarlar
 * (örn. tema için "Varsayılan (Siyah/Beyaz)" seçimi '' olarak saklanır).
 */
const ALLOW_EMPTY_LOCAL_KEYS = new Set<LocalProfileKey>(['themeLightVars', 'themeDarkVars'])

export function isLocalProfileKey(key: string): key is LocalProfileKey {
  return (LOCAL_PROFILE_KEYS as readonly string[]).includes(key)
}

/**
 * Kaydedilecek ayar haritasını lokal profil / çalışma dosyası olarak böler.
 * Lokal anahtarlar asla çalışma dosyasına yazılmaz.
 */
export function partitionSettingsMap(settingsMap: Record<string, string>): {
  local: LocalProfile
  workspace: Record<string, string>
} {
  const local: LocalProfile = {}
  const workspace: Record<string, string> = {}
  for (const [key, value] of Object.entries(settingsMap || {})) {
    if (isLocalProfileKey(key)) {
      local[key] = value
    } else {
      workspace[key] = value
    }
  }
  return { local, workspace }
}

/**
 * Lokal profil değerlerini ayar nesnesinin üzerine yazar (lokal kazanır).
 * Boş lokal değerler çalışma dosyasındaki değeri ezmez; ancak tema değişkenleri
 * (ALLOW_EMPTY_LOCAL_KEYS) için boş string "Varsayılan tema" tercihi olduğundan ezer.
 */
export function mergeLocalProfile<T extends Record<string, unknown>>(
  settingsObj: T,
  local: LocalProfile
): T {
  const merged: Record<string, unknown> = { ...settingsObj }
  for (const key of LOCAL_PROFILE_KEYS) {
    const value = local[key]
    if (typeof value === 'string' && (value.length > 0 || ALLOW_EMPTY_LOCAL_KEYS.has(key))) {
      merged[key] = value
    }
  }
  return merged as T
}

/**
 * İlk geçiş: lokal profil boşsa mevcut (paylaşılan) değerlerle bir kez tohumlar.
 * Sonrasında her PC kendi lokal değerini kullanır; tohumlama bir daha çalışmaz.
 * Tema değişkenlerinde (ALLOW_EMPTY_LOCAL_KEYS) açıkça '' kaydedilmişse yeniden tohumlanmaz.
 */
export function seedLocalProfileFromSettings(
  settingsObj: Record<string, unknown>,
  local: LocalProfile
): LocalProfile {
  const seeded: LocalProfile = { ...local }
  for (const key of LOCAL_PROFILE_KEYS) {
    const current = seeded[key]
    const shouldSeed = ALLOW_EMPTY_LOCAL_KEYS.has(key)
      ? current === undefined
      : current === undefined || current === ''
    if (shouldSeed) {
      const fromSettings = settingsObj[key]
      if (typeof fromSettings === 'string' && fromSettings.length > 0) {
        seeded[key] = fromSettings
      }
    }
  }
  return seeded
}

function profilesEqual(a: LocalProfile, b: LocalProfile): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const k of keys) {
    if ((a as Record<string, unknown>)[k] !== (b as Record<string, unknown>)[k]) return false
  }
  return true
}

export function getLocalProfilePath(dirOverride?: string): string | null {
  try {
    const dir = dirOverride || app.getPath('userData')
    if (!dir) return null
    return path.join(dir, 'local-profile.json')
  } catch {
    return null
  }
}

export function readLocalProfile(dirOverride?: string): LocalProfile {
  const filePath = getLocalProfilePath(dirOverride)
  const vault = getVaultForDir(dirOverride)
  const out: LocalProfile = {}

  if (filePath) {
    try {
      if (fs.existsSync(filePath)) {
        const raw = JSON.parse(fs.readFileSync(filePath, 'utf-8'))
        if (raw && typeof raw === 'object') {
          let needsPlaintextScrub = false
          for (const key of LOCAL_PROFILE_KEYS) {
            const value = (raw as Record<string, unknown>)[key]
            if (typeof value === 'string') {
              if (key === 'ekapPassword') {
                // Eski düz metin ekapPassword kaydını güvenli kasaya taşı ve JSON'dan temizle
                if (value.length > 0 && !vault.hasSecret('ekapPassword')) {
                  vault.setSecret('ekapPassword', value)
                }
                needsPlaintextScrub = true
              } else {
                out[key] = value
              }
            }
          }
          if (needsPlaintextScrub) {
            try {
              const sanitized = { ...(raw as Record<string, unknown>) }
              delete sanitized.ekapPassword
              fs.writeFileSync(filePath, JSON.stringify(sanitized, null, 2), 'utf-8')
            } catch {
              // ignore scrub write error
            }
          }
        }
      }
    } catch {
      // ignore corrupted profile json
    }
  }

  const vaultEkapPass = vault.getSecret('ekapPassword')
  if (vaultEkapPass !== null) {
    out.ekapPassword = vaultEkapPass
  }

  return out
}

export function writeLocalProfile(
  partial: LocalProfile,
  dirOverride?: string
): LocalProfile {
  const current = readLocalProfile(dirOverride)
  const vault = getVaultForDir(dirOverride)
  const merged: LocalProfile = { ...current }
  for (const key of LOCAL_PROFILE_KEYS) {
    const value = partial[key]
    if (typeof value === 'string') merged[key] = value
  }

  if (typeof partial.ekapPassword === 'string') {
    vault.setSecret('ekapPassword', partial.ekapPassword)
  }

  const filePath = getLocalProfilePath(dirOverride)
  if (filePath && !profilesEqual(current, merged)) {
    try {
      const dir = path.dirname(filePath)
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
      const diskPayload: LocalProfile = { ...merged }
      // ekapPassword düz metin local-profile.json dosyasına ASLA yazılmaz!
      delete diskPayload.ekapPassword
      fs.writeFileSync(filePath, JSON.stringify(diskPayload, null, 2), 'utf-8')
    } catch (err) {
      console.warn('[localProfile] Lokal profil kaydedilemedi:', err)
    }
  }
  return merged
}
