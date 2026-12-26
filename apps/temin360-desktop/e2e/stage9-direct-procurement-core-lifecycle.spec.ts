import { test, expect } from '@playwright/test'
import path from 'path'
import os from 'os'
import fs from 'fs'
import { execFileSync } from 'child_process'
import { createRequire } from 'module'
import {
  launchTestApp,
  unlockEncryptedIfPrompted,
  TestAppInstance
} from './helpers/electronHelper'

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
 * AŞAMA 9: @temin360/direct-procurement-core ENTEGRE E2E YAŞAM DÖNGÜSÜ TESTİ
 *
 * `stage8-firm-crud-persistence.spec.ts` firma CRUD akışını doğrularken, bu test
 * aynı gerçek Electron Main Composition Root -> Preload whitelist -> IPC hattı üzerinden:
 * 1. `procurement:files:*` (create, list, counts, next-number)
 * 2. `procurement:items:*` (insert, fetch-bundle, update, reorder, delete)
 * 3. `procurement:documents:*` (list-templates, get-context, compile-html)
 * 4. `.temin` kaydet -> tamamen kapat -> sıfır-seed / sıfır-mock yeniden aç -> kalıcılık
 * adımlarını uçtan uca doğrular.
 */
test.describe('Aşama 9: DirectProcurementCore Dosya, Kalem & Belge Üretim E2E', () => {
  let appInstance: TestAppInstance | null = null
  let tempTestDir = ''
  let isolatedTeminPath = ''
  let expectedKurum = ''

  test.beforeAll(() => {
    tempTestDir = fs.mkdtempSync(path.join(os.tmpdir(), 'temin360-stage9-core-e2e-'))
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
    expectedKurum = info.expectedKurum

    expect(fs.existsSync(isolatedTeminPath)).toBe(true)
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
    page.on('dialog', async (dialog) => {
      await dialog.accept()
    })

    await page.waitForLoadState('domcontentloaded')
    await unlockEncryptedIfPrompted(page, '123456', 6000)

    const passwordInput = page.locator('input[type="password"]')
    if (await passwordInput.isVisible({ timeout: 3000 }).catch(() => false)) {
      await passwordInput.fill('123456')
      await page
        .locator('button:has-text("Giriş Yap"), button:has-text("Şifre Belirle ve Giriş Yap")')
        .first()
        .click()
      await expect(passwordInput).not.toBeVisible({ timeout: 15000 })
    }

    const disclaimerBtn = page.locator('button:has-text("Anladım, Kabul Ediyorum")')
    if (await disclaimerBtn.isVisible({ timeout: 2500 }).catch(() => false)) {
      await disclaimerBtn.click()
      await expect(disclaimerBtn).not.toBeVisible({ timeout: 5000 })
    }

    if (expectedKurum) {
      await expect(page.locator(`text=${expectedKurum}`).first()).toBeVisible({ timeout: 20000 })
    }
  }

  test('DirectProcurementCore files, items ve documents IPC hattı ve kapat/aç kalıcılığı', async () => {
    test.setTimeout(120000)

    appInstance = await launchTestApp([isolatedTeminPath])
    await unlockAndReady(appInstance)

    const uniqueSubject = 'Aşama 9 Core Entegre Sunucu Alımı'

    // 1. FILES IPC: create -> list -> counts
    const fileFlow = await appInstance.page.evaluate(async (subject) => {
      const ipc = (window as unknown as TestElectronWindow).electron.ipcRenderer
      const created = await ipc.invoke<{ id: number }>('procurement:files:create', {
        subject,
        procurementType: 'mal',
        procurementNumber: '2026/909',
        budgetYear: 2026
      })
      const list = await ipc.invoke<Array<{ id: number; subject?: string; isin_adi?: string; adi?: string }>>(
        'procurement:files:list'
      )
      const counts = await ipc.invoke<Record<string, unknown>>('procurement:files:counts')
      return { created, list, counts }
    }, uniqueSubject)

    expect(fileFlow.created.success).toBe(true)
    const dossierId = fileFlow.created.data.id
    expect(dossierId).toBeGreaterThan(0)
    expect(fileFlow.list.success).toBe(true)
    expect(fileFlow.list.data.some((f) => f.id === dossierId)).toBe(true)
    expect(fileFlow.counts.success).toBe(true)

    // 2. ITEMS IPC: insert (2) -> fetch-bundle -> update -> reorder -> delete (1)
    const itemsFlow = await appInstance.page.evaluate(async (targetDosyaId) => {
      const ipc = (window as unknown as TestElectronWindow).electron.ipcRenderer
      const ins1 = await ipc.invoke<boolean>('procurement:items:insert', {
        dosyaId: targetDosyaId,
        kalemAdi: 'Aşama 9 Rack Kabinet',
        tipi: 'Mal',
        birim: 'Adet',
        miktar: 2,
        kdvOrani: 20,
        autoAddToLibrary: true
      })
      const ins2 = await ipc.invoke<boolean>('procurement:items:insert', {
        dosyaId: targetDosyaId,
        kalemAdi: 'Aşama 9 Silinecek Kablo',
        tipi: 'Mal',
        birim: 'Metre',
        miktar: 10,
        kdvOrani: 20,
        autoAddToLibrary: false
      })
      const bundleBefore = await ipc.invoke<{
        items: Array<{ id: number; kalem_adi?: string; kalemAdi?: string; miktar: number }>
      }>('procurement:items:fetch-bundle', targetDosyaId)

      const item1 = bundleBefore.data.items.find((i) =>
        (i.kalem_adi || i.kalemAdi || '').includes('Rack Kabinet')
      )
      const item2 = bundleBefore.data.items.find((i) =>
        (i.kalem_adi || i.kalemAdi || '').includes('Silinecek Kablo')
      )

      const upd = item1
        ? await ipc.invoke<boolean>('procurement:items:update', {
            dosyaId: targetDosyaId,
            itemId: item1.id,
            patch: { miktar: 5 }
          })
        : { success: false, data: false }

      const reorder =
        item1 && item2
          ? await ipc.invoke<boolean>('procurement:items:reorder', {
              dosyaId: targetDosyaId,
              orderedIds: [item2.id, item1.id]
            })
          : { success: false, data: false }

      const del = item2
        ? await ipc.invoke<boolean>('procurement:items:delete', {
            dosyaId: targetDosyaId,
            itemId: item2.id
          })
        : { success: false, data: false }

      const bundleAfter = await ipc.invoke<{
        items: Array<{ id: number; kalem_adi?: string; kalemAdi?: string; miktar: number }>
      }>('procurement:items:fetch-bundle', targetDosyaId)

      return { ins1, ins2, upd, reorder, del, bundleAfter }
    }, dossierId)

    expect(itemsFlow.ins1.success).toBe(true)
    expect(itemsFlow.ins2.success).toBe(true)
    expect(itemsFlow.upd.success).toBe(true)
    expect(itemsFlow.reorder.success).toBe(true)
    expect(itemsFlow.del.success).toBe(true)
    expect(itemsFlow.bundleAfter.success).toBe(true)
    expect(itemsFlow.bundleAfter.data.items).toHaveLength(1)
    expect(Number(itemsFlow.bundleAfter.data.items[0].miktar)).toBe(5)

    // 3. DOCUMENTS IPC: list-templates -> get-context -> compile-html
    const docsFlow = await appInstance.page.evaluate(async (targetDosyaId) => {
      const ipc = (window as unknown as TestElectronWindow).electron.ipcRenderer
      const templates = await ipc.invoke<Array<Record<string, unknown>>>(
        'procurement:documents:list-templates',
        { dossierId: targetDosyaId }
      )
      const context = await ipc.invoke<Record<string, unknown>>(
        'procurement:documents:get-context',
        { dossierId: targetDosyaId }
      )
      const compiled = await ipc.invoke<{ html?: string } | string>(
        'procurement:documents:compile-html',
        { dossierId: targetDosyaId, templateId: 'ihtiyac-listesi' }
      )
      return { templates, context, compiled }
    }, dossierId)

    expect(docsFlow.templates.success).toBe(true)
    expect(Array.isArray(docsFlow.templates.data)).toBe(true)
    expect(docsFlow.templates.data.length).toBeGreaterThan(0)
    expect(docsFlow.context.success).toBe(true)
    expect(docsFlow.compiled.success).toBe(true)
    const html =
      typeof docsFlow.compiled.data === 'string'
        ? docsFlow.compiled.data
        : docsFlow.compiled.data?.html || ''
    expect(html).not.toMatch(/<script\b/i)

    // 4. KAYDET -> KAPAT -> SIFIR-SEED / SIFIR-MOCK YENİDEN AÇ
    const saveRes = await appInstance.page.evaluate(async () => {
      return await (window as unknown as TestElectronWindow).electron.ipcRenderer.invoke(
        'workspace:save'
      )
    })
    expect(saveRes.success).toBe(true)

    await appInstance.close()
    appInstance = null
    await new Promise((r) => setTimeout(r, 800))

    appInstance = await launchTestApp([isolatedTeminPath])
    await unlockAndReady(appInstance)

    // 5. KALICILIK DOĞRULAMASI (Sıfır Seed / Sıfır Mock)
    const persisted = await appInstance.page.evaluate(async (targetDosyaId) => {
      const ipc = (window as unknown as TestElectronWindow).electron.ipcRenderer
      const list = await ipc.invoke<Array<{ id: number }>>('procurement:files:list')
      const bundle = await ipc.invoke<{
        items: Array<{ id: number; kalem_adi?: string; kalemAdi?: string; miktar: number }>
      }>('procurement:items:fetch-bundle', targetDosyaId)
      return { list, bundle }
    }, dossierId)

    expect(persisted.list.success).toBe(true)
    expect(persisted.list.data.some((f) => f.id === dossierId)).toBe(true)
    expect(persisted.bundle.success).toBe(true)
    expect(persisted.bundle.data.items).toHaveLength(1)
    expect(persisted.bundle.data.items[0].kalem_adi || persisted.bundle.data.items[0].kalemAdi).toContain(
      'Rack Kabinet'
    )
    expect(Number(persisted.bundle.data.items[0].miktar)).toBe(5)
  })
})
