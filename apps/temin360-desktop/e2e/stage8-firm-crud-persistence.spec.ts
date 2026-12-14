import { test, expect } from '@playwright/test'
import path from 'path'
import os from 'os'
import fs from 'fs'
import { execFileSync } from 'child_process'
import { createRequire } from 'module'
import { launchTestApp, TestAppInstance } from './helpers/electronHelper'

const nodeRequire = createRequire(__filename)

interface IpcEnvelope<T = unknown> {
  success: boolean
  data: T
  error?: { code?: string; message?: string } | string
}

interface TestElectronWindow extends Window {
  __teminStores?: {
    useSettingsStore?: { getState: () => { setDisclaimerAccepted: (v: boolean) => void } }
    useWorkspaceStore?: { getState: () => { setActiveDosyaId: (id: number) => void } }
  }
  electron: {
    ipcRenderer: {
      invoke: <T = unknown>(channel: string, ...args: unknown[]) => Promise<IpcEnvelope<T>>
    }
  }
}

/**
 * AŞAMA 8 / ADIM 4: @temin360/direct-procurement-core FİRMA CRUD & .TEMİN KALICILIK E2E TESTİ
 *
 * Kabul Kriterleri:
 * 1. İzole geçici .temin paketi üretilir (sabit ID veya kullanıcı verisi kullanılmaz).
 * 2. Electron Main Composition Root + Preload whitelist + `procurement:firms:*` IPC akışı uçtan uca doğrulanır.
 * 3. Firma oluşturma, tekilleştirme, dosyaya davet, güncelleme (yasaklılık durumu + belge) ve silme çalıştırılır.
 * 4. Bir firma silinirken diğer firmanın tekliflerinin ve `TANIM_Firma` havuz kaydının korunduğu doğrulanır.
 * 5. İstekli Firmalar & Piyasa Fiyat Araştırması ekranlarında gerçek UI durumu doğrulanır.
 * 6. Electron TAMAMEN kapatılır ve aynı `.temin` dosyası sıfır-seed / sıfır-mock ile yeniden açılarak
 *    tüm firma, yasaklılık ve teklif ilişkilerinin diskte kalıcı olduğu doğrulanır.
 */
test.describe('Aşama 8 Adım 4: DirectProcurementCore Firma CRUD & .temin Kalıcılık E2E', () => {
  let appInstance: TestAppInstance | null = null
  let tempTestDir = ''
  let isolatedTeminPath = ''
  let expectedDosyaId = 0
  let expectedKurum = ''

  test.beforeAll(() => {
    tempTestDir = fs.mkdtempSync(path.join(os.tmpdir(), 'temin360-stage8-firm-e2e-'))
    const electronBinary = nodeRequire('electron') as unknown as string
    const scriptPath = path.resolve(__dirname, '../scripts/generate-stage6-test-file.js')

    execFileSync(electronBinary, [scriptPath, tempTestDir], {
      env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
      stdio: 'inherit'
    })

    const infoPath = path.join(tempTestDir, 'stage6-info.json')
    expect(fs.existsSync(infoPath)).toBe(true)

    const info = JSON.parse(fs.readFileSync(infoPath, 'utf-8'))
    isolatedTeminPath = info.isolatedTeminPath
    expectedDosyaId = info.expectedDosyaId
    expectedKurum = info.expectedKurum

    expect(fs.existsSync(isolatedTeminPath)).toBe(true)
    expect(expectedDosyaId).toBeGreaterThan(0)
  })

  test.afterAll(async () => {
    if (appInstance) {
      await appInstance.close()
      appInstance = null
    }
    if (tempTestDir && fs.existsSync(tempTestDir)) {
      fs.rmSync(tempTestDir, { recursive: true, force: true })
    }
  })

  async function unlockAndReady(instance: TestAppInstance): Promise<void> {
    const { page, electronApp } = instance
    await electronApp.evaluate(({ dialog }) => {
      dialog.showMessageBoxSync = () => 0
    })
    await page.evaluate(() => {
      window.confirm = () => true
      window.alert = () => {}
    })
    page.on('dialog', async (d) => {
      await d.accept()
    })

    await page.waitForLoadState('domcontentloaded')
    await expect(page.locator(`text=${expectedKurum}`).first()).toBeVisible({ timeout: 30000 })

    const passwordInput = page.locator('input[type="password"]')
    if (await passwordInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await passwordInput.fill('123456')
      const loginBtn = page
        .locator('button:has-text("Giriş Yap"), button:has-text("Şifre Belirle ve Giriş Yap")')
        .first()
      await loginBtn.click()
      await expect(passwordInput).not.toBeVisible({ timeout: 15000 })
    }

    await page.evaluate(() => {
      const stores = (window as unknown as TestElectronWindow).__teminStores
      if (stores?.useSettingsStore) {
        stores.useSettingsStore.getState().setDisclaimerAccepted(true)
      }
    })
    const disclaimerBtn = page.locator('button:has-text("Anladım, Kabul Ediyorum")')
    if (await disclaimerBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await disclaimerBtn.click({ force: true }).catch(() => {})
      await expect(disclaimerBtn).not.toBeVisible({ timeout: 5000 }).catch(() => {})
    }
  }

  test('Firma CRUD IPC + UI + Teklif Bütünlüğü + Kapat/Aç .temin Kalıcılığı', async () => {
    test.setTimeout(240000)

    // 1. Electron başlat
    appInstance = await launchTestApp([isolatedTeminPath])
    await unlockAndReady(appInstance)
    let { page } = appInstance

    // Aktif dosyayı dinamik ID ile seç
    await page.evaluate((dosyaId) => {
      const stores = (window as unknown as TestElectronWindow).__teminStores
      if (stores?.useWorkspaceStore) {
        stores.useWorkspaceStore.getState().setActiveDosyaId(dosyaId)
      }
      sessionStorage.setItem('workspace_dosya_id', String(dosyaId))
    }, expectedDosyaId)

    // Dinamik kalem oluştur (sabit ID yok)
    const createdItemId = await page.evaluate(async (dosyaId) => {
      const ipc = (window as unknown as TestElectronWindow).electron.ipcRenderer
      const runRes = await ipc.invoke(
        'db:run',
        "INSERT INTO DATA_TeminKalem (temin_dosya_id, sira_no, kalem_adi, miktar, birim, kdv_orani) VALUES (?, 1, 'Endüstriyel Barkod Okuyucu', 5, 'Adet', 20)",
        [dosyaId]
      )
      if (!runRes?.success) throw new Error('Kalem eklenemedi: ' + String(runRes?.error))
      const q = await ipc.invoke<Array<{ id: number }>>(
        'db:query',
        'SELECT id FROM DATA_TeminKalem WHERE temin_dosya_id = ? ORDER BY id DESC LIMIT 1',
        [dosyaId]
      )
      return Number(q.data[0].id)
    }, expectedDosyaId)
    expect(createdItemId).toBeGreaterThan(0)

    // 2. Yeni `procurement:firms:*` IPC kanalları üzerinden Firma A & Firma B oluştur ve dosyaya bağla
    const setupRes = await page.evaluate(
      async ({ dosyaId, kalemId }) => {
        const ipc = (window as unknown as TestElectronWindow).electron.ipcRenderer
        type CreateResult = {
          poolFirm: { id: number }
          dossierFirm: { temin_firma_id: number }
          createdPoolFirm: boolean
          alreadyLinked: boolean
        }

        const resA = await ipc.invoke<CreateResult>('procurement:firms:create-and-invite', {
          dosyaId,
          input: {
            unvan: 'Alfa Entegrasyon Test Ltd.',
            vergi_no: '9012345678',
            telefon: '0312 500 01 01',
            email: 'alfa@entegrasyon.test',
            sehir: 'Ankara'
          }
        })
        if (!resA.success) throw new Error('Firma A eklenemedi: ' + JSON.stringify(resA.error))

        // Aynı VKN ile tekrar çağırıldığında havuzda tekilleştirilip mükerrer bağlanmamalı
        const dupA = await ipc.invoke<CreateResult>('procurement:firms:create-and-invite', {
          dosyaId,
          input: {
            unvan: 'alfa entegrasyon test ltd.',
            vergi_no: '9012345678'
          }
        })
        if (!dupA.success) throw new Error('Dup kontrol hatası: ' + JSON.stringify(dupA.error))

        const resB = await ipc.invoke<CreateResult>('procurement:firms:create-and-invite', {
          dosyaId,
          input: {
            unvan: 'Beta Kalıcılık Test A.Ş.',
            vergi_no: '9087654321',
            telefon: '0212 600 02 02',
            email: 'beta@kalicilik.test',
            sehir: 'İstanbul'
          }
        })
        if (!resB.success) throw new Error('Firma B eklenemedi: ' + JSON.stringify(resB.error))

        const linkA = resA.data.dossierFirm.temin_firma_id
        const linkB = resB.data.dossierFirm.temin_firma_id

        // Her iki firma için `procurement:enter-quote` IPC üzerinden teklif kaydet
        const qA = await ipc.invoke('procurement:enter-quote', {
          fileId: dosyaId,
          itemId: kalemId,
          bidderId: linkA,
          unitPriceTL: '4500.00',
          at: '2026-12-02'
        })
        if (!qA.success) throw new Error('Firma A teklifi girilemedi: ' + JSON.stringify(qA.error))

        const qB = await ipc.invoke('procurement:enter-quote', {
          fileId: dosyaId,
          itemId: kalemId,
          bidderId: linkB,
          unitPriceTL: '4100.00',
          at: '2026-12-02'
        })
        if (!qB.success) throw new Error('Firma B teklifi girilemedi: ' + JSON.stringify(qB.error))

        // Firma B yasaklılık durumu ve belge güncellemesi
        const updB = await ipc.invoke('procurement:firms:update', {
          dosyaId,
          teminFirmaId: linkB,
          patch: {
            yasaklilik_durumu: 'Temiz',
            yasaklilik_belgesi: 'attachments/beta-ekap-temiz.pdf'
          }
        })
        if (!updB.success) throw new Error('Firma B güncellenemedi: ' + JSON.stringify(updB.error))

        return {
          poolAId: resA.data.poolFirm.id,
          poolBId: resB.data.poolFirm.id,
          linkA,
          linkB,
          dupCreatedPool: dupA.data.createdPoolFirm,
          dupAlreadyLinked: dupA.data.alreadyLinked
        }
      },
      { dosyaId: expectedDosyaId, kalemId: createdItemId }
    )

    expect(setupRes.dupCreatedPool).toBe(false)
    expect(setupRes.dupAlreadyLinked).toBe(true)

    // 3. Firma A'yı dosyadan çıkar — yalnızca Firma A'nın teklifi silinmeli, Firma B'nin teklifi korunmalı
    const removeRes = await page.evaluate(
      async ({ dosyaId, linkA }) => {
        const ipc = (window as unknown as TestElectronWindow).electron.ipcRenderer
        return ipc.invoke<{
          deletedOfferCount: number
          firms: Array<{ temin_firma_id: number; offer_count: number }>
        }>('procurement:firms:remove', {
          dosyaId,
          teminFirmaId: linkA
        })
      },
      { dosyaId: expectedDosyaId, linkA: setupRes.linkA }
    )

    expect(removeRes.success).toBe(true)
    expect(removeRes.data.deletedOfferCount).toBe(1)
    expect(removeRes.data.firms).toHaveLength(1)
    expect(removeRes.data.firms[0].temin_firma_id).toBe(setupRes.linkB)
    expect(removeRes.data.firms[0].offer_count).toBe(1)

    // 4. Piyasa Fiyat Araştırması ekranında canlı UI doğrulaması (`usePiyasaFiyatData` -> `procurement:firms:*`)
    await page.evaluate(() => {
      window.location.hash = '#/dosya/piyasa-fiyat-arastirmasi'
    })
    await expect(page.locator('text=Teklifler & Piyasa Fiyat Araştırması').first()).toBeVisible({
      timeout: 25000
    })
    await expect(page.locator('text=Beta Kalıcılık Test A.Ş.').first()).toBeVisible({
      timeout: 15000
    })

    // Canlı UI üzerinden + Yeni Firma modalı ile 3. firma ekle (hook -> IPC -> SQLite uçtan uca)
    const newFirmBtn = page.locator('button:has-text("Yeni Firma")').first()
    if (!(await newFirmBtn.isVisible({ timeout: 2000 }).catch(() => false))) {
      const firmsTabBtn = page.locator('button:has-text("İstekli Firmalar")').first()
      if (await firmsTabBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
        await firmsTabBtn.click({ force: true })
      }
    }
    await expect(newFirmBtn).toBeVisible({ timeout: 10000 })
    await newFirmBtn.click({ force: true })
    // "+ Yeni Firma" doğrudan "Yeni İstekli Firma Kaydı" modalını açar (eski akışta
    // önce seçim modalı açılırsa içindeki "+ Yeni Firma Kaydı" butonuna tıklar).
    const newFirmModalTitle = page.locator('text=Yeni İstekli Firma Kaydı').first()
    if (!(await newFirmModalTitle.isVisible({ timeout: 2500 }).catch(() => false))) {
      const newFirmEntryBtn = page.locator('button:has-text("Yeni Firma Kaydı")').first()
      await expect(newFirmEntryBtn).toBeVisible({ timeout: 10000 })
      await newFirmEntryBtn.click()
    }
    await expect(newFirmModalTitle).toBeVisible({
      timeout: 10000
    })
    await page
      .locator('input[placeholder*="ABC Medikal"], input[placeholder*="Örn:"]')
      .first()
      .fill('Gamma UI E2E Ltd.')
    await page.locator('input[placeholder*="VKN"]').first().fill('9055544433')
    await page.locator('input[placeholder*="0312"]').first().fill('03127000303')
    await page.locator('input[placeholder*="info@firma.com"]').first().fill('gamma@ui-e2e.test')
    await page.locator('input[placeholder*="Çankaya"]').first().fill('İzmir')
    await page.locator('button:has-text("Kaydet ve Dosyaya Ekle")').first().click()
    await expect(page.locator('text=Yeni İstekli Firma Kaydı').first()).not.toBeVisible({
      timeout: 10000
    })
    await expect(page.locator('text=Gamma UI E2E Ltd.').first()).toBeVisible({ timeout: 15000 })

    // 5. Electron'u TAMAMEN kapat (disk kaydını flush et)
    await appInstance.close()
    appInstance = null

    // 6. Aynı .temin dosyasını sıfır-seed / sıfır-mock ile yeniden aç
    appInstance = await launchTestApp([isolatedTeminPath])
    await unlockAndReady(appInstance)
    page = appInstance.page

    // 7. Yeniden açılış sonrası firma, yasaklılık, havuz ve teklif kalıcılığını doğrula
    const persisted = await page.evaluate(
      async ({ dosyaId, linkB, poolAId, kalemId }) => {
        const ipc = (window as unknown as TestElectronWindow).electron.ipcRenderer
        const dossierFirmsRes = await ipc.invoke<
          Array<{
            unvan: string
            yasaklilik_durumu: string | null
            yasaklilik_belgesi: string | null
            offer_count: number
          }>
        >('procurement:firms:list-dossier', dosyaId)
        const poolFirmsRes = await ipc.invoke<Array<{ id: number }>>('procurement:firms:list-pool')
        const offersRes = await ipc.invoke<
          Array<{ temin_firma_id: number; temin_kalem_id: number; birim_fiyat: number }>
        >(
          'db:query',
          'SELECT temin_firma_id, temin_kalem_id, birim_fiyat FROM DATA_TeminKalemTeklif WHERE temin_dosya_id = ?',
          [dosyaId]
        )

        return {
          dossierFirmsRes,
          poolHasA: poolFirmsRes.success && poolFirmsRes.data.some((p) => p.id === poolAId),
          offers: offersRes.success ? offersRes.data : [],
          expectedLinkB: linkB,
          expectedKalemId: kalemId
        }
      },
      {
        dosyaId: expectedDosyaId,
        linkB: setupRes.linkB,
        poolAId: setupRes.poolAId,
        kalemId: createdItemId
      }
    )

    expect(persisted.dossierFirmsRes.success).toBe(true)
    expect(persisted.dossierFirmsRes.data).toHaveLength(2)

    const persistedBeta = persisted.dossierFirmsRes.data.find(
      (f) => f.unvan === 'Beta Kalıcılık Test A.Ş.'
    )
    const persistedGamma = persisted.dossierFirmsRes.data.find(
      (f) => f.unvan === 'Gamma UI E2E Ltd.'
    )
    expect(persistedBeta).toBeDefined()
    expect(persistedBeta?.yasaklilik_durumu).toBe('Temiz')
    expect(persistedBeta?.yasaklilik_belgesi).toBe('attachments/beta-ekap-temiz.pdf')
    expect(persistedBeta?.offer_count).toBe(1)
    expect(persistedGamma).toBeDefined()
    expect(persistedGamma?.offer_count).toBe(0)

    expect(persisted.poolHasA).toBe(true)
    expect(persisted.offers).toHaveLength(1)
    expect(persisted.offers[0].temin_firma_id).toBe(setupRes.linkB)
    expect(persisted.offers[0].temin_kalem_id).toBe(createdItemId)
    expect(Number(persisted.offers[0].birim_fiyat)).toBe(4100)
  })
})
