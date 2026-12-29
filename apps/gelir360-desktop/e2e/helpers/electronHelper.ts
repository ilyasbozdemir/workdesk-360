import { _electron as electron, expect, ElectronApplication, Page } from '@playwright/test'
import path from 'path'
import os from 'os'
import fs from 'fs'
import { execSync } from 'child_process'

export interface TestAppInstance {
  electronApp: ElectronApplication
  page: Page
  userDataDir: string
  consoleLogs: { type: string; text: string; location?: string }[]
  pageErrors: Error[]
  assertNoUnhandledErrors: () => void
  assertNoCriticalConsoleErrors: (extraAllowedPatterns?: (string | RegExp)[]) => void
  close: (options?: { assertNoErrors?: boolean }) => Promise<void>
}

export interface LaunchTestAppOptions {
  extraArgs?: string[]
  enableSingleInstanceLock?: boolean
  userDataDir?: string
}

export function resolveWindowsDesktopDir(): string {
  const customDir = process.env.E2E_DESKTOP_DIR ? process.env.E2E_DESKTOP_DIR.trim() : null
  if (customDir) {
    if (!fs.existsSync(customDir)) {
      fs.mkdirSync(customDir, { recursive: true })
    }
    return customDir
  }
  if (process.platform === 'win32') {
    try {
      const psOutput = execSync(
        'powershell -NoProfile -Command "[Environment]::GetFolderPath(\'Desktop\')"',
        { encoding: 'utf-8', timeout: 5000 }
      ).trim()
      if (psOutput && fs.existsSync(psOutput)) {
        return psOutput
      }
    } catch {
      // ignore
    }

    const oneDriveDesktop = path.join(os.homedir(), 'OneDrive', 'Desktop')
    if (fs.existsSync(oneDriveDesktop)) return oneDriveDesktop

    const oneDriveMasaustu = path.join(os.homedir(), 'OneDrive', 'Masaüstü')
    if (fs.existsSync(oneDriveMasaustu)) return oneDriveMasaustu
  }

  const standardDesktop = path.join(os.homedir(), 'Desktop')
  if (!fs.existsSync(standardDesktop)) {
    fs.mkdirSync(standardDesktop, { recursive: true })
  }
  return standardDesktop
}

export const DESKTOP_DIR = resolveWindowsDesktopDir()
export const DESKTOP_TEST_DIR = path.join(DESKTOP_DIR, 'Temin360-E2E-Test')
export const DESKTOP_TEST_FILE = path.join(DESKTOP_TEST_DIR, 'e2e-test-kurumu.temin')
export const DESKTOP_SECOND_FILE = path.join(DESKTOP_TEST_DIR, 'e2e-ikinci-kurum.temin')
export const SCREENSHOTS_DIR = path.resolve(__dirname, '../../e2e-screenshots')

export async function launchTestApp(
  argsOrOptions: string[] | LaunchTestAppOptions = []
): Promise<TestAppInstance> {
  let extraArgs: string[] = []
  let enableSingleInstanceLock = false
  let customUserDataDir: string | undefined

  if (Array.isArray(argsOrOptions)) {
    extraArgs = argsOrOptions
  } else {
    extraArgs = argsOrOptions.extraArgs || []
    enableSingleInstanceLock = argsOrOptions.enableSingleInstanceLock || false
    customUserDataDir = argsOrOptions.userDataDir
  }

  if (!fs.existsSync(SCREENSHOTS_DIR)) {
    fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true })
  }

  const appDir = path.resolve(__dirname, '../..')
  const mainScript = path.join(appDir, 'out/main/index.js')

  // Build edilmiş out/main/index.js yoksa CI'da anlamlı hata ver
  if (!fs.existsSync(mainScript)) {
    throw new Error(
      `[E2E] out/main/index.js bulunamadı: ${mainScript}\n` +
        `Lütfen önce "electron-vite build" çalıştırın: pnpm --filter temin360-desktop build`
    )
  }

  const userDataDir =
    customUserDataDir || fs.mkdtempSync(path.join(os.tmpdir(), 'temin360-e2e-session-'))

  const consoleLogs: { type: string; text: string; location?: string }[] = []
  const pageErrors: Error[] = []

  const defaultHeadlessFlags = [
    '--disable-gpu',
    '--disable-dev-shm-usage',
    '--no-sandbox',
    '--disable-setuid-sandbox',
    // CI/headless ortamlarda Chromium GPU process crash'ini önle
    '--disable-accelerated-2d-canvas',
    '--disable-background-networking'
  ]

  const launchArgs = [
    mainScript,
    ...(enableSingleInstanceLock ? [] : ['--multi-instance']),
    `--user-data-dir=${userDataDir}`,
    ...defaultHeadlessFlags,
    ...extraArgs
  ]

  // Case-insensitive ELECTRON_RUN_AS_NODE temizliği:
  // generate-e2e-test-file.js ELECTRON_RUN_AS_NODE=1 ile çalışıyor olabilir.
  // Bu var kalmışsa Electron normal uygulama modunda başlamak yerine
  // Node.js modunda başlar ve BrowserWindow oluşturmaz → firstWindow() asla çözümlenmez.
  const cleanEnv: Record<string, string> = {}
  for (const [key, val] of Object.entries(process.env)) {
    if (key.toUpperCase() === 'ELECTRON_RUN_AS_NODE') continue
    if (val !== undefined) cleanEnv[key] = val
  }

  // Electron executable path'i açıkça belirle (pnpm monorepo hoisting belirsizliklerini önler)
  const electronBinaryPath: string = require('electron') as unknown as string

  console.log('[launchTestApp] Launching Electron:', electronBinaryPath)
  console.log('[launchTestApp] mainScript:', mainScript)
  console.log('[launchTestApp] userDataDir:', userDataDir)
  console.log('[launchTestApp] ELECTRON_RUN_AS_NODE in cleanEnv:', 'ELECTRON_RUN_AS_NODE' in cleanEnv)

  const electronApp = await electron.launch({
    executablePath: electronBinaryPath,
    args: launchArgs,
    cwd: appDir,
    env: {
      ...cleanEnv,
      NODE_ENV: 'test',
      ELECTRON_ENABLE_LOGGING: '1',
      // CI'da renderer konsol loglarını main process'e yönlendir
      ELECTRON_ENABLE_STACK_DUMPING: '1'
    },
    // launch timeout: Electron binary start + main process init için.
    // Ayrı firstWindow timeout'u aşağıda kullanılır.
    timeout: 90000
  })

  console.log('[launchTestApp] electron.launch() resolved, waiting for firstWindow()...')

  // firstWindow için ek timeout: DB init + migration + BrowserWindow show
  const page = await Promise.race([
    electronApp.firstWindow(),
    new Promise<never>((_, reject) =>
      setTimeout(
        () => reject(new Error('[E2E] firstWindow() 90s içinde çözümlenmedi. Electron main süreci pencere açmıyor olabilir. ELECTRON_RUN_AS_NODE veya DB init hatasını kontrol edin.')),
        90000
      )
    )
  ])

  console.log('[launchTestApp] firstWindow() resolved!')

  // Track console logs and errors — firstWindow'dan ÖNCE kayıt başlamadı ama
  // kritik hataların büyük çoğunluğu uygulama yüklendikten sonra gerçekleşir.
  page.on('console', (msg) => {
    const text = msg.text()
    const type = msg.type()
    consoleLogs.push({
      type,
      text,
      location: msg.location()?.url
    })
    if (type === 'error') {
      console.error(`[RENDERER CONSOLE ERROR] ${text}`)
    }
  })

  page.on('pageerror', (err) => {
    pageErrors.push(err)
    console.error(`[RENDERER UNHANDLED ERROR] ${err.message}`)
  })

  const assertNoUnhandledErrors = (): void => {
    if (pageErrors.length > 0) {
      const messages = pageErrors.map((e) => e.stack || e.message).join('\n---\n')
      throw new Error(
        `[E2E ASSERTION FAILED] Renderer sürecinde ${pageErrors.length} adet beklenmeyen JavaScript hatası (pageerror) tespit edildi:\n${messages}`
      )
    }
  }

  const assertNoCriticalConsoleErrors = (extraAllowedPatterns: (string | RegExp)[] = []): void => {
    const defaultAllowed = [
      'Failed to load resource: net::ERR_FILE_NOT_FOUND',
      'Failed to load resource: net::ERR_INVALID_URL',
      'favicon.ico',
      'Electron Security Warning'
    ]
    const allAllowed = [...defaultAllowed, ...extraAllowedPatterns]
    const criticalErrors = consoleLogs.filter(
      (log) =>
        log.type === 'error' &&
        !allAllowed.some((pattern) =>
          typeof pattern === 'string' ? log.text.includes(pattern) : pattern.test(log.text)
        )
    )
    if (criticalErrors.length > 0) {
      const messages = criticalErrors
        .map((l) => `${l.text} (${l.location || 'unknown'})`)
        .join('\n')
      throw new Error(
        `[E2E ASSERTION FAILED] Renderer konsolunda ${criticalErrors.length} adet kritik hata tespit edildi:\n${messages}`
      )
    }
  }

  const close = async (options?: { assertNoErrors?: boolean }): Promise<void> => {
    try {
      if (options?.assertNoErrors !== false) {
        assertNoUnhandledErrors()
      }
    } finally {
      try {
        if (electronApp) {
          const proc = electronApp.process()
          await electronApp.close().catch(() => {})
          if (proc && !proc.killed) {
            try {
              proc.kill('SIGKILL')
            } catch {}
          }
        }
      } catch (e: unknown) {
        const msg = e instanceof Error ? e.message : String(e)
        console.warn('Error while closing Electron app:', msg)
      } finally {
        try {
          if (userDataDir && fs.existsSync(userDataDir)) {
            fs.rmSync(userDataDir, { recursive: true, force: true })
          }
        } catch {
          // Geçici test dizini silme hatası ihmal edilebilir
        }
      }
    }
  }

  return {
    electronApp,
    page,
    userDataDir,
    consoleLogs,
    pageErrors,
    assertNoUnhandledErrors,
    assertNoCriticalConsoleErrors,
    close
  }
}

export function cleanTestArtifacts(): void {
  if (fs.existsSync(DESKTOP_TEST_DIR)) {
    try {
      const files = fs.readdirSync(DESKTOP_TEST_DIR)
      for (const file of files) {
        if (
          file.endsWith('.lock') ||
          file.includes('temp') ||
          file.includes('kalicilik') ||
          file.includes('izolasyon')
        ) {
          try {
            fs.unlinkSync(path.join(DESKTOP_TEST_DIR, file))
          } catch {
            // ignore
          }
        }
      }
    } catch {
      // ignore
    }
  }
}

export async function mockOpenFileDialog(
  electronApp: ElectronApplication,
  targetFilePath: string
): Promise<void> {
  await electronApp.evaluate(async ({ dialog }, filePath) => {
    dialog.showOpenDialog = async () => ({
      canceled: false,
      filePaths: [filePath]
    })
  }, targetFilePath)
}

export async function mockSaveFileDialog(
  electronApp: ElectronApplication,
  targetFilePath: string
): Promise<void> {
  await electronApp.evaluate(async ({ dialog }, filePath) => {
    dialog.showSaveDialog = async () => ({
      canceled: false,
      filePath
    })
  }, targetFilePath)
}

export function createIsolatedFixtureCopy(sourceFile: string, tag: string): string {
  const safeTag = tag.replace(/[^a-zA-Z0-9_-]/g, '-')
  const target = path.join(DESKTOP_TEST_DIR, `temp-isolated-${safeTag}.temin`)
  fs.copyFileSync(sourceFile, target)
  return target
}

export async function unlockEncryptedIfPrompted(
  page: Page,
  password = '123456',
  timeout = 10000
): Promise<boolean> {
  const unlockHeading = page.locator('text=Şifreli Çalışma Dosyasını Aç').first()
  // Playwright's locator.isVisible({ timeout }) ignores timeout and returns immediately.
  // Use waitFor({ state: 'visible', timeout }) so the async IPC-triggered unlock modal is awaited.
  const appeared = await unlockHeading
    .waitFor({ state: 'visible', timeout })
    .then(() => true)
    .catch(() => false)

  if (!appeared) {
    return false
  }

  const pwdInput = page.locator('input[placeholder="Dosya şifreleme parolanızı girin"]').first()
  if (await pwdInput.isVisible().catch(() => false)) {
    await pwdInput.fill(password)
  } else {
    await page.locator('input[type="password"]').first().fill(password)
  }

  const submitBtn = page.locator('button[type="submit"]:has-text("Kilidi Aç")').first()
  if (await submitBtn.isVisible().catch(() => false)) {
    await submitBtn.click()
  } else {
    await page.locator('button[type="submit"]').first().click()
  }

  await expect(unlockHeading).not.toBeVisible({ timeout: 15000 })
  return true
}

export async function takeE2EScreenshot(page: Page, fileName: string): Promise<string> {
  const screenshotPath = path.join(SCREENSHOTS_DIR, fileName)
  await page.screenshot({ path: screenshotPath, fullPage: true })
  console.log(`📸 Ekran görüntüsü kaydedildi: ${screenshotPath}`)
  return screenshotPath
}
