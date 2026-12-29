import { app, shell, BrowserWindow, ipcMain } from 'electron'
import { join, resolve, dirname } from 'path'
import { spawn, execFileSync } from 'child_process'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import fs from 'fs'
import { resolveKnownApp, isWorkspaceAppId, isTrustedDevPackage } from './appAllowlist'

let mainWindow: BrowserWindow | null = null

function getIconPath(): string | undefined {
  const possiblePaths = [
    join(__dirname, '../../resources/icon.ico'),
    join(__dirname, '../../resources/icon.png'),
    join(process.resourcesPath, 'icon.ico'),
    join(process.resourcesPath, 'icon.png')
  ]

  for (const p of possiblePaths) {
    if (fs.existsSync(p)) {
      return p
    }
  }
  return undefined
}

function getRepoRoot(): string {
  // __dirname in dev: apps/app-workspace/out/main
  return resolve(__dirname, '../../../..')
}

export interface AppDetectionResult {
  /** Çalıştırılabilir (EXE) kurulu sürüm bulundu mu? */
  installed: boolean
  isDevSource?: boolean
  /** Monorepo içinde kaynak kodu mevcut mu? (kurulu anlamına gelmez) */
  sourceAvailable?: boolean
  /** Bu makinede gerçekten başlatılabilir mi? (EXE veya tanımlı dev script'i) */
  launchable?: boolean
  /** Kurulu sürüm için kaldırıcı (uninstaller) bulundu mu? */
  canUninstall?: boolean
  /** Yerel NSIS kurulum dosyası (*-setup.exe) mevcut mu? */
  installerAvailable?: boolean
  /** Yerel kurulum dosyası yolu */
  installerPath?: string
  /** Tespit edilen sürüm (kayıt defteri veya package.json) */
  version?: string
  /** Geliştirici modunda kullanılacak paket adı */
  packageName?: string
  path?: string
  details?: string
}

interface RegistryAppInfo {
  exePath: string | null
  installLocation: string | null
  uninstallString: string | null
  displayVersion: string | null
}

function readDevScriptInfo(
  appDir: string
): { packageName: string; version?: string; hasDevScript: boolean } | null {
  try {
    const pkg = JSON.parse(fs.readFileSync(join(appDir, 'package.json'), 'utf-8')) as {
      name?: string
      version?: string
      scripts?: Record<string, string>
    }
    if (!pkg.name) return null
    return {
      packageName: pkg.name,
      version: pkg.version,
      hasDevScript: Boolean(pkg.scripts?.dev)
    }
  } catch {
    return null
  }
}

function findLocalInstaller(folderName: string): string | null {
  if (app.isPackaged) return null
  const distDir = resolve(getRepoRoot(), `apps/${folderName}/dist-local`)
  if (!fs.existsSync(distDir)) return null
  try {
    const candidates = fs
      .readdirSync(distDir)
      .filter((name) => /-setup\.exe$/i.test(name))
      .map((name) => join(distDir, name))
      .filter((fullPath) => {
        try {
          return fs.statSync(fullPath).isFile()
        } catch {
          return false
        }
      })
      .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)
    return candidates[0] ?? null
  } catch {
    return null
  }
}

function queryRegValue(key: string, valueName: string): string | null {
  try {
    const valOut = execFileSync('reg', ['query', key, '/v', valueName], {
      encoding: 'utf-8',
      windowsHide: true,
      timeout: 1000
    })
    const regex = new RegExp(`${valueName}\\s+REG_(?:EXPAND_)?SZ\\s+(.+)`, 'i')
    const match = valOut.match(regex)
    return match?.[1]?.trim().replace(/^"|"$/g, '') || null
  } catch {
    return null
  }
}

function findAppInfoInWindowsRegistry(displayName: string, exeName: string): RegistryAppInfo | null {
  if (process.platform !== 'win32') return null
  const roots = [
    'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
    'HKLM\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall',
    'HKLM\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall'
  ]
  for (const root of roots) {
    try {
      const output = execFileSync('reg', ['query', root, '/s', '/f', displayName, '/d'], {
        encoding: 'utf-8',
        windowsHide: true,
        timeout: 1500
      })
      const keyLines = output
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line.startsWith('HKEY_'))
      for (const key of keyLines) {
        const installLocation = queryRegValue(key, 'InstallLocation')
        const uninstallString = queryRegValue(key, 'UninstallString')
        const displayVersion = queryRegValue(key, 'DisplayVersion')
        if (installLocation) {
          const candidate = join(installLocation, exeName)
          if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
            return { exePath: candidate, installLocation, uninstallString, displayVersion }
          }
        }
        if (uninstallString) {
          return { exePath: null, installLocation, uninstallString, displayVersion }
        }
      }
    } catch {
      // Erişim veya kayıt bulunamadığında diğer köke geç
    }
  }
  return null
}

function findUninstallExecutable(exePath: string | null, displayName: string): string | null {
  if (!exePath) return null
  const dir = dirname(exePath)
  const candidates = [
    join(dir, `Uninstall ${displayName}.exe`),
    join(dir, 'Uninstall.exe'),
    join(dir, 'uninstall.exe')
  ]
  for (const c of candidates) {
    try {
      if (fs.existsSync(c) && fs.statSync(c).isFile()) return c
    } catch {
      // ignore
    }
  }
  return null
}

function extractExeFromUninstallString(raw: string | null): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  const quotedMatch = trimmed.match(/^"([^"]+\.exe)"/i)
  if (quotedMatch?.[1] && fs.existsSync(quotedMatch[1])) return quotedMatch[1]
  const plainMatch = trimmed.match(/^([^\s"]+\.exe)/i)
  if (plainMatch?.[1] && fs.existsSync(plainMatch[1])) return plainMatch[1]
  return null
}

function detectApp(appId: unknown): AppDetectionResult {
  if (isWorkspaceAppId(appId)) {
    return {
      installed: true,
      isDevSource: is.dev,
      path: process.execPath,
      details: 'Çalışan Workspace 360 oturumu'
    }
  }

  // Güvenilmeyen girdi: yalnızca allowlist'teki uygulamalar için dosya sistemine bakılır.
  const known = resolveKnownApp(appId)
  if (!known) {
    return {
      installed: false,
      details: 'Uygulama henüz kurulu değil veya planlama aşamasında.'
    }
  }

  const repoRoot = getRepoRoot()
  const localAppData = process.env.LOCALAPPDATA || ''
  const programFiles = process.env.ProgramFiles || ''
  const programFilesX86 = process.env['ProgramFiles(x86)'] || ''

  const folderName = known.folderName
  const exeName = known.exeName
  const folderNamesToCheck = known.installedFolderNames
  const installerPath = findLocalInstaller(folderName)
  const registryInfo = findAppInfoInWindowsRegistry(known.displayName, exeName)
  const registryUninstallExe = extractExeFromUninstallString(registryInfo?.uninstallString ?? null)

  // 1. Monorepo içinde yerel paketlenmiş (dist-local/win-unpacked) EXE kontrolü (yalnızca dev/unpacked ortamda)
  if (!app.isPackaged) {
    const localDevUnpacked = resolve(repoRoot, `apps/${folderName}/dist-local/win-unpacked/${exeName}`)
    if (fs.existsSync(localDevUnpacked)) {
      return {
        installed: true,
        isDevSource: false,
        canUninstall: Boolean(findUninstallExecutable(localDevUnpacked, known.displayName) || registryUninstallExe),
        installerAvailable: Boolean(installerPath),
        installerPath: installerPath ?? undefined,
        version: registryInfo?.displayVersion ?? undefined,
        path: localDevUnpacked,
        details: `Yerel paketlenmiş sürüm (${folderName}/dist-local/win-unpacked)`
      }
    }
  }

  // 2. Standart Windows kurulum dizinleri kontrolü (gerçek kurulu binary'ler)
  const candidatePaths: string[] = []
  for (const f of folderNamesToCheck) {
    candidatePaths.push(
      join(localAppData, 'Programs', f, exeName),
      join(localAppData, f, exeName),
      join(programFiles, f, exeName),
      join(programFilesX86, f, exeName)
    )
  }

  for (const p of candidatePaths) {
    if (p && fs.existsSync(p)) {
      const localUninstaller = findUninstallExecutable(p, known.displayName)
      return {
        installed: true,
        isDevSource: false,
        canUninstall: Boolean(localUninstaller || registryUninstallExe),
        installerAvailable: Boolean(installerPath),
        installerPath: installerPath ?? undefined,
        version: registryInfo?.displayVersion ?? undefined,
        path: p,
        details: 'Windows kurulu sürüm'
      }
    }
  }

  // 2b. Windows Kayıt Defteri (Uninstall InstallLocation) kontrolü
  if (registryInfo?.exePath) {
    const localUninstaller = findUninstallExecutable(registryInfo.exePath, known.displayName)
    return {
      installed: true,
      isDevSource: false,
      canUninstall: Boolean(localUninstaller || registryUninstallExe),
      installerAvailable: Boolean(installerPath),
      installerPath: installerPath ?? undefined,
      version: registryInfo.displayVersion ?? undefined,
      path: registryInfo.exePath,
      details: 'Windows Kayıt Defteri (kurulu sürüm)'
    }
  }

  // 3. Monorepo geliştirici ortamı kaynak kodu kontrolü (yalnızca dev ortamda, kurulu anlamına gelmez)
  if (!app.isPackaged) {
    const appDir = resolve(repoRoot, `apps/${folderName}`)
    if (fs.existsSync(join(appDir, 'package.json'))) {
      const info = readDevScriptInfo(appDir)
      const launchable = Boolean(info?.hasDevScript)
      return {
        installed: false,
        isDevSource: true,
        sourceAvailable: true,
        launchable,
        canUninstall: false,
        installerAvailable: Boolean(installerPath),
        installerPath: installerPath ?? undefined,
        version: info?.version,
        packageName: info?.packageName,
        path: appDir,
        details: launchable
          ? `Geliştirici ortamı kaynak kodu (apps/${folderName})`
          : `Kurulu değil; kaynak kodu var ancak tanımlı bir "dev" script'i yok.`
      }
    }
  }

  return {
    installed: false,
    canUninstall: false,
    installerAvailable: Boolean(installerPath),
    installerPath: installerPath ?? undefined,
    details: 'Uygulama henüz kurulu değil veya planlama aşamasında.'
  }
}

async function launchApp(appId: unknown): Promise<{ success: boolean; message: string }> {
  if (isWorkspaceAppId(appId)) {
    return { success: false, message: 'Workspace 360 zaten çalışıyor.' }
  }
  const known = resolveKnownApp(appId)
  if (!known) {
    return { success: false, message: 'Bilinmeyen veya kayıtlı olmayan uygulama kimliği.' }
  }
  const detection = detectApp(appId)

  // 1) Kurulu çalıştırılabilir dosya (yalnızca gerçek bir DOSYA ise spawn edilir)
  if (
    detection.installed &&
    detection.path &&
    fs.existsSync(detection.path) &&
    fs.statSync(detection.path).isFile()
  ) {
    return new Promise((resolvePromise) => {
      let resolved = false
      const finish = (res: { success: boolean; message: string }): void => {
        if (!resolved) {
          resolved = true
          resolvePromise(res)
        }
      }
      try {
        const child = spawn(detection.path!, [], { detached: true, stdio: 'ignore' })
        child.on('error', (err) => finish({ success: false, message: `Başlatma hatası: ${err.message}` }))
        child.on('exit', (code) => {
          if (code !== null && code !== 0) {
            finish({ success: false, message: `${appId} başlatılamadı (çıkış kodu: ${code}).` })
          }
        })
        setTimeout(() => {
          child.unref()
          finish({ success: true, message: `${appId} başlatıldı.` })
        }, 500)
      } catch (err: unknown) {
        finish({
          success: false,
          message: `Başlatma hatası: ${err instanceof Error ? err.message : String(err)}`
        })
      }
    })
  }

  // 2) Kaynak koddan geliştirici modunda başlatma (paketin kendi dev script'i ile)
  if (
    detection.sourceAvailable &&
    detection.launchable &&
    isTrustedDevPackage(known, detection.packageName)
  ) {
    return new Promise((resolvePromise) => {
      let resolved = false
      const finish = (res: { success: boolean; message: string }): void => {
        if (!resolved) {
          resolved = true
          resolvePromise(res)
        }
      }
      try {
        const pnpmCmd = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm'
        // Argümanlar allowlist'ten doğrulanmış sabit değerlerdir (shell:true yalnızca pnpm.cmd için gerekli).
        const child = spawn(pnpmCmd, ['--filter', known.folderName, 'dev'], {
          cwd: getRepoRoot(),
          shell: true,
          detached: true,
          stdio: 'ignore'
        })
        child.on('error', (err) =>
          finish({ success: false, message: `Geliştirici modu başlatma hatası: ${err.message}` })
        )
        child.on('exit', (code) => {
          if (code !== null && code !== 0) {
            finish({
              success: false,
              message: `${appId} geliştirici süreci sonlandı (çıkış kodu: ${code}).`
            })
          }
        })
        setTimeout(() => {
          child.unref()
          finish({
            success: true,
            message: `${appId} geliştirici modunda (pnpm --filter ${known.folderName} dev) başlatılıyor...`
          })
        }, 600)
      } catch (err: unknown) {
        finish({
          success: false,
          message: `Başlatma hatası: ${err instanceof Error ? err.message : String(err)}`
        })
      }
    })
  }

  if (detection.sourceAvailable) {
    return {
      success: false,
      message: `${appId} için kaynak kodu var ancak başlatılabilir bir "dev" script'i tanımlı değil.`
    }
  }

  return {
    success: false,
    message: `${appId} bulunamadı veya henüz yayınlanmadı.`
  }
}

interface ReleaseFeedEntry {
  version: string
  releaseTag?: string
  releaseChannel?: string
  publishedAt?: string
  assetName?: string
  downloadUrl?: string
  notes?: string
  sha256?: string
}

interface ReleaseFeedData {
  schemaVersion: number
  updatedAt: string
  repository: string
  source: 'local' | 'github'
  releases: Record<string, ReleaseFeedEntry>
}

function readLocalReleaseFeed(): ReleaseFeedData | null {
  const candidates = [
    join(__dirname, '../../resources/ecosystem-releases.json'),
    join(process.resourcesPath, 'ecosystem-releases.json')
  ]
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        const parsed = JSON.parse(fs.readFileSync(p, 'utf-8')) as Omit<ReleaseFeedData, 'source'>
        if (parsed && typeof parsed === 'object' && parsed.releases) {
          return { ...parsed, source: 'local' }
        }
      }
    } catch {
      // devam et
    }
  }
  return null
}

async function getReleaseFeed(forceRemote = false): Promise<ReleaseFeedData | null> {
  const local = readLocalReleaseFeed()
  if (!forceRemote) return local

  try {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 5000)
    const response = await fetch(
      'https://raw.githubusercontent.com/ilyasbozdemir/workdesk-360/main/apps/app-workspace/resources/ecosystem-releases.json',
      { signal: controller.signal, headers: { Accept: 'application/json' } }
    )
    clearTimeout(timeout)
    if (response.ok) {
      const remote = (await response.json()) as Omit<ReleaseFeedData, 'source'>
      if (remote && typeof remote === 'object' && remote.releases) {
        return {
          schemaVersion: remote.schemaVersion ?? local?.schemaVersion ?? 1,
          updatedAt: remote.updatedAt ?? new Date().toISOString(),
          repository: remote.repository ?? local?.repository ?? 'ilyasbozdemir/workdesk-360',
          source: 'github',
          releases: {
            ...(local?.releases ?? {}),
            ...remote.releases
          }
        }
      }
    }
  } catch {
    // Ağ yoksa yerel dosyaya dön
  }
  return local
}

async function installApp(
  appId: unknown
): Promise<{ success: boolean; message: string; action?: string }> {
  const known = resolveKnownApp(appId)
  if (!known) {
    return { success: false, message: 'Bilinmeyen veya kayıtlı olmayan uygulama kimliği.' }
  }

  const installerPath = findLocalInstaller(known.folderName)
  if (installerPath && fs.existsSync(installerPath) && fs.statSync(installerPath).isFile()) {
    try {
      const child = spawn(installerPath, [], { detached: true, stdio: 'ignore' })
      child.unref()
      return {
        success: true,
        action: 'installer-started',
        message: `${known.displayName} kurulum sihirbazı başlatıldı (${known.folderName}).`
      }
    } catch (err: unknown) {
      return {
        success: false,
        message: `Kurulum başlatılamadı: ${err instanceof Error ? err.message : String(err)}`
      }
    }
  }

  const feed = readLocalReleaseFeed()
  const entry = typeof appId === 'string' ? feed?.releases?.[appId] : undefined
  const releasesUrl =
    entry?.downloadUrl && entry.downloadUrl.startsWith('https://github.com/ilyasbozdemir/')
      ? entry.downloadUrl
      : 'https://github.com/ilyasbozdemir/workdesk-360/releases'
  await shell.openExternal(releasesUrl)
  return {
    success: true,
    action: 'opened-url',
    message: `${known.displayName} için yerel setup bulunamadı; sürüm sayfası açıldı.`
  }
}

async function uninstallApp(
  appId: unknown
): Promise<{ success: boolean; message: string; action?: string }> {
  if (isWorkspaceAppId(appId)) {
    return { success: false, message: 'Workspace 360 kendisini kaldıramaz.' }
  }
  const known = resolveKnownApp(appId)
  if (!known) {
    return { success: false, message: 'Bilinmeyen veya kayıtlı olmayan uygulama kimliği.' }
  }

  const detection = detectApp(appId)
  const registryInfo = findAppInfoInWindowsRegistry(known.displayName, known.exeName)
  const uninstallerExe =
    extractExeFromUninstallString(registryInfo?.uninstallString ?? null) ||
    findUninstallExecutable(detection.path ?? null, known.displayName)

  if (!uninstallerExe || !fs.existsSync(uninstallerExe) || !fs.statSync(uninstallerExe).isFile()) {
    return {
      success: false,
      message: `${known.displayName} için sistemde kayıtlı bir kaldırıcı (uninstaller) bulunamadı.`
    }
  }

  try {
    const child = spawn(uninstallerExe, [], { detached: true, stdio: 'ignore' })
    child.unref()
    return {
      success: true,
      action: 'uninstaller-started',
      message: `${known.displayName} kaldırma sihirbazı başlatıldı. İşlem tamamlanınca "Yenile"ye basın.`
    }
  } catch (err: unknown) {
    return {
      success: false,
      message: `Kaldırma başlatılamadı: ${err instanceof Error ? err.message : String(err)}`
    }
  }
}

async function revealAppLocation(
  appId: unknown
): Promise<{ success: boolean; message: string; action?: string }> {
  const known = resolveKnownApp(appId)
  if (!known) {
    return { success: false, message: 'Bilinmeyen veya kayıtlı olmayan uygulama kimliği.' }
  }
  const detection = detectApp(appId)
  if (!detection.path || !fs.existsSync(detection.path)) {
    return { success: false, message: `${known.displayName} için yerel dosya yolu bulunamadı.` }
  }
  if (fs.statSync(detection.path).isFile()) {
    shell.showItemInFolder(detection.path)
  } else {
    await shell.openPath(detection.path)
  }
  return {
    success: true,
    action: 'revealed',
    message: `${known.displayName} klasörü açıldı.`
  }
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 980,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    frame: false,
    ...(process.platform === 'darwin' ? { titleBarStyle: 'hidden' as const } : {}),
    title: 'Workspace 360 — WorkSuite 360 Merkezi Çalışma Alanı',
    icon: getIconPath(),
    webPreferences: {
      preload: join(__dirname, '../preload/index.mjs'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window:maximized-change', true)
  })

  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window:maximized-change', false)
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle('workspace:launch-app', async (_event, appId: unknown) => {
    return await launchApp(appId)
  })

  ipcMain.handle('workspace:check-app', async (_event, appId: unknown) => {
    return detectApp(appId)
  })

  ipcMain.handle('workspace:install-app', async (_event, appId: unknown) => {
    return await installApp(appId)
  })

  ipcMain.handle('workspace:uninstall-app', async (_event, appId: unknown) => {
    return await uninstallApp(appId)
  })

  ipcMain.handle('workspace:reveal-app', async (_event, appId: unknown) => {
    return await revealAppLocation(appId)
  })

  ipcMain.handle('workspace:get-release-feed', async (_event, forceRemote: unknown) => {
    return await getReleaseFeed(Boolean(forceRemote))
  })

  ipcMain.handle('workspace:get-system-info', async () => {
    return {
      platform: process.platform,
      arch: process.arch,
      nodeVersion: process.versions.node,
      electronVersion: process.versions.electron
    }
  })

  ipcMain.handle('window:is-maximized', () => {
    return mainWindow?.isMaximized() ?? false
  })

  ipcMain.on('window:minimize', () => {
    mainWindow?.minimize()
  })

  ipcMain.on('window:maximize', () => {
    if (mainWindow?.isMaximized()) {
      mainWindow.unmaximize()
    } else {
      mainWindow?.maximize()
    }
  })

  ipcMain.on('window:close', () => {
    mainWindow?.close()
  })
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('dev.ilyasbozdemir.workspace360')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  registerIpcHandlers()
  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
