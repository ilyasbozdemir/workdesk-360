// @vitest-environment node
import { describe, expect, it, afterEach } from 'vitest'
import fs from 'fs'
import os from 'os'
import path from 'path'
import {
  isLocalProfileKey,
  mergeLocalProfile,
  partitionSettingsMap,
  readLocalProfile,
  seedLocalProfileFromSettings,
  writeLocalProfile
} from '../localProfile'

describe('partitionSettingsMap (PC lokal / çalışma dosyası ayrımı)', () => {
  it('yönetici adı/unvan ve EKAP alanlarını lokala ayırır', () => {
    const { local, workspace } = partitionSettingsMap({
      adminName: 'X Kişisi',
      adminTitle: 'Müdür',
      ekapUsername: 'xekap',
      ekapPassword: 'secret',
      useDesktopUserAsDefault: 'true',
      institutionName: 'Kurum A',
      theme: 'dark'
    })
    expect(local).toEqual({
      adminName: 'X Kişisi',
      adminTitle: 'Müdür',
      ekapUsername: 'xekap',
      ekapPassword: 'secret',
      useDesktopUserAsDefault: 'true'
    })
    expect(workspace).toEqual({ institutionName: 'Kurum A', theme: 'dark' })
  })

  it('tema değişkenlerini (themeLightVars/themeDarkVars) lokala ayırır', () => {
    const { local, workspace } = partitionSettingsMap({
      themeLightVars: '--primary-100: #4dd0e1;',
      themeDarkVars: '--primary-100: #143d41;',
      institutionName: 'Kurum A'
    })
    expect(local).toEqual({
      themeLightVars: '--primary-100: #4dd0e1;',
      themeDarkVars: '--primary-100: #143d41;'
    })
    expect(workspace).toEqual({ institutionName: 'Kurum A' })
    expect(isLocalProfileKey('themeLightVars')).toBe(true)
    expect(isLocalProfileKey('themeDarkVars')).toBe(true)
  })

  it('kimlik doğrulama çekirdeğini (adminUsername/adminPassword) lokala ALMAZ', () => {
    const { local, workspace } = partitionSettingsMap({
      adminUsername: 'admin',
      adminPassword: 'hash'
    })
    expect(local).toEqual({})
    expect(workspace).toEqual({ adminUsername: 'admin', adminPassword: 'hash' })
    expect(isLocalProfileKey('adminUsername')).toBe(false)
    expect(isLocalProfileKey('adminName')).toBe(true)
  })
})

describe('mergeLocalProfile / seedLocalProfileFromSettings', () => {
  it('lokal ad paylaşılan ayarı ezer (X PC adı Y PC değerini göstermez)', () => {
    const merged = mergeLocalProfile(
      { adminName: 'Dosyadaki Ortak Ad', adminTitle: 'Unvan' },
      { adminName: 'Bu Cihazın Adı' }
    )
    expect(merged.adminName).toBe('Bu Cihazın Adı')
    expect(merged.adminTitle).toBe('Unvan')
  })

  it('tema için açık boş string (Varsayılan tema) paylaşılan temayı ezer ve yeniden tohumlanmaz', () => {
    const merged = mergeLocalProfile(
      { themeLightVars: '--primary-100: #4dd0e1;', themeDarkVars: '--primary-100: #143d41;' },
      { themeLightVars: '', themeDarkVars: '' }
    )
    expect(merged.themeLightVars).toBe('')
    expect(merged.themeDarkVars).toBe('')

    const reseeded = seedLocalProfileFromSettings(
      { themeLightVars: '--primary-100: #4dd0e1;', themeDarkVars: '--primary-100: #143d41;' },
      { themeLightVars: '', themeDarkVars: '' }
    )
    expect(reseeded.themeLightVars).toBe('')
    expect(reseeded.themeDarkVars).toBe('')

    const initialSeed = seedLocalProfileFromSettings(
      { themeLightVars: '--primary-100: #4dd0e1;' },
      {}
    )
    expect(initialSeed.themeLightVars).toBe('--primary-100: #4dd0e1;')
  })

  it('boş lokal değer paylaşılan ayarı ezmez', () => {
    const merged = mergeLocalProfile({ adminName: 'Ortak Ad' }, { adminName: '' })
    expect(merged.adminName).toBe('Ortak Ad')
  })

  it('ilk geçişte lokali paylaşılan değerlerle tohumlar, sonrakini ezmez', () => {
    const seeded = seedLocalProfileFromSettings(
      { adminName: 'Ortak Ad', adminTitle: 'Unvan' },
      {}
    )
    expect(seeded.adminName).toBe('Ortak Ad')

    const reseeded = seedLocalProfileFromSettings(
      { adminName: 'Başka Cihazın Adı' },
      { adminName: 'Bu Cihazın Adı' }
    )
    expect(reseeded.adminName).toBe('Bu Cihazın Adı')
  })
})

describe('local-profile.json dosya kalıcılığı (cihaz lokal)', () => {
  let tmpDir: string
  afterEach(() => {
    if (tmpDir && fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  it('X PC değeri yazılır, başka dizin (Y PC) onu görmez', () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'temin-localprofile-'))
    const pcXDir = path.join(tmpDir, 'pc-x')
    const pcYDir = path.join(tmpDir, 'pc-y')

    writeLocalProfile({ adminName: 'X Kişisi' }, pcXDir)
    writeLocalProfile({ adminName: 'M Kişisi' }, pcYDir)

    expect(readLocalProfile(pcXDir).adminName).toBe('X Kişisi')
    expect(readLocalProfile(pcYDir).adminName).toBe('M Kişisi')
  })

  it('yazma mevcut lokal değerleri koruyarak birleştirir', () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'temin-localprofile-'))
    writeLocalProfile({ adminName: 'X Kişisi' }, tmpDir)
    writeLocalProfile({ adminTitle: 'Müdür' }, tmpDir)
    const profile = readLocalProfile(tmpDir)
    expect(profile.adminName).toBe('X Kişisi')
    expect(profile.adminTitle).toBe('Müdür')
  })
})
