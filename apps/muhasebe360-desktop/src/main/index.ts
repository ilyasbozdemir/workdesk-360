import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { join } from 'path'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import { MuhasebeDatabase } from './database/muhasebeDatabase'
import { importFromTeminFile } from './database/teminImporter'
import type {
  CreateButceTertipInput,
  CreateEmanetTeminatInput,
  CreateHesapInput,
  CreateYevmiyeFisInput,
  FisDurumu,
  FisTuru,
  PlanTipi,
  TeminatDurumu
} from '../shared/types'

let mainWindow: BrowserWindow | null = null
let db: MuhasebeDatabase | null = null

function getDatabase(): MuhasebeDatabase {
  if (!db) {
    const dbPath = join(app.getPath('userData'), 'muhasebe360.sqlite')
    db = new MuhasebeDatabase(dbPath)
  }
  return db
}

function registerIpcHandlers(): void {
  ipcMain.handle('muhasebe:dashboard', (_e, planTipi: PlanTipi) => {
    return getDatabase().getDashboardSummary(planTipi)
  })

  ipcMain.handle('muhasebe:accounts:list', (_e, planTipi: PlanTipi, search?: string) => {
    return getDatabase().listAccounts(planTipi, search)
  })

  ipcMain.handle('muhasebe:accounts:create', (_e, input: CreateHesapInput) => {
    return getDatabase().createAccount(input)
  })

  ipcMain.handle(
    'muhasebe:entries:list',
    (_e, planTipi: PlanTipi, durum?: FisDurumu | 'all', fisTuru?: FisTuru | 'all') => {
      return getDatabase().listEntries(planTipi, durum, fisTuru)
    }
  )

  ipcMain.handle('muhasebe:entries:get', (_e, fisId: number) => {
    return getDatabase().getEntryById(fisId)
  })

  ipcMain.handle('muhasebe:entries:create-draft', (_e, input: CreateYevmiyeFisInput) => {
    return getDatabase().createDraftEntry(input)
  })

  ipcMain.handle('muhasebe:entries:post', (_e, fisId: number) => {
    return getDatabase().postEntry(fisId)
  })

  ipcMain.handle('muhasebe:entries:reverse', (_e, fisId: number, tarih?: string) => {
    return getDatabase().reverseEntry(fisId, tarih)
  })

  ipcMain.handle('muhasebe:entries:delete-draft', (_e, fisId: number) => {
    getDatabase().deleteDraftEntry(fisId)
    return true
  })

  ipcMain.handle(
    'muhasebe:reports:trial-balance',
    (_e, planTipi: PlanTipi, baslangic?: string | null, bitis?: string | null) => {
      return getDatabase().getTrialBalance(planTipi, baslangic, bitis)
    }
  )

  ipcMain.handle('muhasebe:reports:ledger', (_e, planTipi: PlanTipi, hesapKodu: string) => {
    return getDatabase().getLedger(planTipi, hesapKodu)
  })

  ipcMain.handle('muhasebe:budget:list', (_e, yil?: number) => {
    return getDatabase().listBudgetItems(yil)
  })

  ipcMain.handle('muhasebe:budget:create', (_e, input: CreateButceTertipInput) => {
    return getDatabase().createBudgetItem(input)
  })

  ipcMain.handle('muhasebe:guarantees:list', (_e, durum?: TeminatDurumu | 'all') => {
    return getDatabase().listGuarantees(durum)
  })

  ipcMain.handle('muhasebe:guarantees:create', (_e, input: CreateEmanetTeminatInput) => {
    return getDatabase().createGuarantee(input)
  })

  ipcMain.handle(
    'muhasebe:guarantees:update-status',
    (_e, id: number, durum: TeminatDurumu) => {
      return getDatabase().updateGuaranteeStatus(id, durum)
    }
  )

  ipcMain.handle('muhasebe:import-temin', async () => {
    const res = await dialog.showOpenDialog({
      title: 'Temin 360 (.temin) Dosyası Seç',
      properties: ['openFile'],
      filters: [
        { name: 'Temin 360 Proje Dosyası', extensions: ['temin', 'sqlite', 'db'] },
        { name: 'Tüm Dosyalar', extensions: ['*'] }
      ]
    })
    if (res.canceled || res.filePaths.length === 0) {
      return { canceled: true, importedBudgetCount: 0 }
    }
    return importFromTeminFile(res.filePaths[0], getDatabase())
  })
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 1024,
    minHeight: 680,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#020617',
    title: 'MUHASEBE 360 - Çift Kayıtlı Muhasebe Sistemi',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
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

app.whenReady().then(() => {
  electronApp.setAppUserModelId('dev.ilyasbozdemir.muhasebe360')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  getDatabase()
  registerIpcHandlers()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (db) {
    db.close()
    db = null
  }
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
