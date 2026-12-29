import { BrowserWindow, dialog, ipcMain } from 'electron'
import * as fs from 'node:fs/promises'
import {
  extractDossierCalendarEvents,
  filterCalendarEvents,
  generateIcsCalendar,
  type CalendarFilterOptions,
  type DossierCalendarEvent,
  type DossierCalendarSnapshotInput,
  type DossierCalendarSource,
} from '@temin360/direct-procurement-core'
import { workspaceManager } from '../../database/workspace'

export type CalendarExportScope = 'active' | 'selected' | 'all'

export interface CalendarExportRequest extends CalendarFilterOptions {
  scope: CalendarExportScope
  dosyaIds?: number[]
  calName?: string
}

export interface CalendarDossierListItem {
  id: number
  temin_no: string | null
  konu: string
  tur: string | null
  status: string | null
  dosya_acilis_tarihi: string | null
  updated_at: string | null
}

function asOptionalString(val: unknown): string | null {
  if (typeof val !== 'string') return null
  const trimmed = val.trim()
  return trimmed.length > 0 ? trimmed : null
}

function sanitizeFileToken(raw: string): string {
  return (
    raw
      .trim()
      .toLowerCase()
      .replace(/[/\\:*?"<>|]+/g, '-')
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'takvim'
  )
}

function buildFilteredEventsForRequest(req: CalendarExportRequest): {
  events: DossierCalendarEvent[]
  dossierCount: number
  firstDosyaNo: string | null
} {
  const db = workspaceManager.getDb()
  if (!db) {
    throw new Error('Aktif çalışma alanı açık değil.')
  }

  const requestedIds = Array.isArray(req.dosyaIds)
    ? req.dosyaIds.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0)
    : []

  if ((req.scope === 'active' || req.scope === 'selected') && requestedIds.length === 0) {
    return { events: [], dossierCount: 0, firstDosyaNo: null }
  }

  let dossierRows: Record<string, unknown>[] = []
  if (req.scope === 'all') {
    dossierRows = db
      .prepare(
        `SELECT d.*, b.ad AS birim_adi_joined
         FROM DATA_TeminDosyasi d
         LEFT JOIN TANIM_Birim b ON b.id = d.birim_id
         WHERE COALESCE(d.is_deleted, 0) = 0
         ORDER BY d.id DESC`,
      )
      .all() as Record<string, unknown>[]
  } else {
    const placeholders = requestedIds.map(() => '?').join(', ')
    dossierRows = db
      .prepare(
        `SELECT d.*, b.ad AS birim_adi_joined
         FROM DATA_TeminDosyasi d
         LEFT JOIN TANIM_Birim b ON b.id = d.birim_id
         WHERE COALESCE(d.is_deleted, 0) = 0
           AND d.id IN (${placeholders})
         ORDER BY d.id DESC`,
      )
      .all(...requestedIds) as Record<string, unknown>[]
  }

  if (dossierRows.length === 0) {
    return { events: [], dossierCount: 0, firstDosyaNo: null }
  }

  const targetIds = dossierRows.map((r) => Number(r.id)).filter((n) => Number.isFinite(n))
  const inClause = targetIds.map(() => '?').join(', ')

  const kalemMap = new Map<number, { count: number; firstAt: string | null }>()
  try {
    const kalemRows = db
      .prepare(
        `SELECT temin_dosya_id, COUNT(*) AS cnt, MIN(created_at) AS first_at
         FROM DATA_TeminKalem
         WHERE COALESCE(is_deleted, 0) = 0
           AND temin_dosya_id IN (${inClause})
         GROUP BY temin_dosya_id`,
      )
      .all(...targetIds) as Array<{ temin_dosya_id: number; cnt: number; first_at: string | null }>
    for (const row of kalemRows) {
      kalemMap.set(Number(row.temin_dosya_id), {
        count: Number(row.cnt) || 0,
        firstAt: asOptionalString(row.first_at),
      })
    }
  } catch {
    // Opsiyonel tablo/kolon farklarında sessizce atla
  }

  const firmaMap = new Map<number, { count: number; hasWinner: boolean }>()
  try {
    const firmaRows = db
      .prepare(
        `SELECT temin_dosya_id, COUNT(*) AS cnt, MAX(CASE WHEN COALESCE(kazanan, 0) = 1 THEN 1 ELSE 0 END) AS has_winner
         FROM DATA_TeminFirma
         WHERE COALESCE(is_deleted, 0) = 0
           AND temin_dosya_id IN (${inClause})
         GROUP BY temin_dosya_id`,
      )
      .all(...targetIds) as Array<{ temin_dosya_id: number; cnt: number; has_winner: number }>
    for (const row of firmaRows) {
      firmaMap.set(Number(row.temin_dosya_id), {
        count: Number(row.cnt) || 0,
        hasWinner: Number(row.has_winner) === 1,
      })
    }
  } catch {
    // Opsiyonel tablo/kolon farklarında sessizce atla
  }

  const bidMap = new Map<number, { count: number; lastAt: string | null }>()
  try {
    const bidRows = db
      .prepare(
        `SELECT temin_dosya_id, COUNT(*) AS cnt, MAX(created_at) AS last_at
         FROM DATA_TeminKalemTeklif
         WHERE COALESCE(is_deleted, 0) = 0
           AND temin_dosya_id IN (${inClause})
         GROUP BY temin_dosya_id`,
      )
      .all(...targetIds) as Array<{ temin_dosya_id: number; cnt: number; last_at: string | null }>
    for (const row of bidRows) {
      bidMap.set(Number(row.temin_dosya_id), {
        count: Number(row.cnt) || 0,
        lastAt: asOptionalString(row.last_at),
      })
    }
  } catch {
    // Opsiyonel tablo/kolon farklarında sessizce atla
  }

  const snapshotMap = new Map<number, DossierCalendarSnapshotInput[]>()
  try {
    const snapRows = db
      .prepare(
        `SELECT id, dosya_id, sablon_kodu, created_at, updated_at
         FROM DATA_TeminBelgeSnapshot
         WHERE dosya_id IN (${inClause})
         ORDER BY id ASC`,
      )
      .all(...targetIds) as Array<{
      id: number
      dosya_id: number
      sablon_kodu: string
      created_at: string | null
      updated_at: string | null
    }>
    for (const row of snapRows) {
      const list = snapshotMap.get(Number(row.dosya_id)) ?? []
      list.push({
        id: Number(row.id),
        sablonKodu: String(row.sablon_kodu || ''),
        createdAt: asOptionalString(row.created_at),
        updatedAt: asOptionalString(row.updated_at),
      })
      snapshotMap.set(Number(row.dosya_id), list)
    }
  } catch {
    // Opsiyonel tablo/kolon farklarında sessizce atla
  }

  const now = new Date()
  const rawEvents: DossierCalendarEvent[] = []

  for (const row of dossierRows) {
    const id = Number(row.id)
    const kalem = kalemMap.get(id)
    const firma = firmaMap.get(id)
    const bid = bidMap.get(id)
    const snapshots = snapshotMap.get(id) ?? []

    const source: DossierCalendarSource = {
      id,
      teminNo: asOptionalString(row.temin_no),
      konu: asOptionalString(row.konu) || `Doğrudan Temin Dosyası #${id}`,
      tur: asOptionalString(row.tur),
      status: asOptionalString(row.status),
      durumAsamaId: typeof row.durum_asama_id === 'number' ? row.durum_asama_id : null,
      birimAdi: asOptionalString(row.birim_adi_joined) || asOptionalString(row.birim),
      dosyaAcilisTarihi: asOptionalString(row.dosya_acilis_tarihi),
      sonTeklifVermeTarihi: asOptionalString(row.son_teklif_verme_tarihi),
      onayTarihi: asOptionalString(row.onay_tarihi),
      piyasaFiyatOnayTarihi: asOptionalString(row.piyasa_fiyat_onay_tarihi),
      teminTarihi: asOptionalString(row.temin_tarihi),
      teslimTarihi: asOptionalString(row.teslim_tarihi),
      createdAt: asOptionalString(row.created_at),
      updatedAt: asOptionalString(row.updated_at),
      isDeleted: Number(row.is_deleted) === 1,
      kalemCount: kalem?.count ?? 0,
      firstKalemAt: kalem?.firstAt ?? null,
      firmaCount: firma?.count ?? 0,
      bidCount: bid?.count ?? 0,
      lastBidAt: bid?.lastAt ?? null,
      kazananSelected: firma?.hasWinner ?? false,
      snapshots,
    }

    rawEvents.push(...extractDossierCalendarEvents(source, now))
  }

  const filtered = filterCalendarEvents(rawEvents, {
    dateFrom: req.dateFrom ?? null,
    dateTo: req.dateTo ?? null,
    importantOnly: Boolean(req.importantOnly),
    includeRealized: req.includeRealized !== false,
    includePlanned: req.includePlanned !== false,
  })

  filtered.sort((a, b) => a.dtStart.localeCompare(b.dtStart))

  return {
    events: filtered,
    dossierCount: dossierRows.length,
    firstDosyaNo: asOptionalString(dossierRows[0]?.temin_no) || `#${dossierRows[0]?.id ?? ''}`,
  }
}

export function registerCalendarIpcHandlers(): void {
  ipcMain.handle('calendar:list-dossiers', async () => {
    try {
      const db = workspaceManager.getDb()
      if (!db) {
        return { success: false, error: 'Aktif çalışma alanı açık değil.', dossiers: [] }
      }
      const dossiers = db
        .prepare(
          `SELECT id, temin_no, konu, tur, status, dosya_acilis_tarihi, updated_at
           FROM DATA_TeminDosyasi
           WHERE COALESCE(is_deleted, 0) = 0
           ORDER BY id DESC`,
        )
        .all() as CalendarDossierListItem[]

      return { success: true, dossiers }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        dossiers: [],
      }
    }
  })

  ipcMain.handle('calendar:build-ics-preview', async (_event, req: CalendarExportRequest) => {
    try {
      const { events, dossierCount } = buildFilteredEventsForRequest(req)
      const realizedCount = events.filter((e) => e.kind === 'realized').length
      const plannedCount = events.filter((e) => e.kind === 'planned').length
      const cancelledCount = events.filter((e) => e.status === 'CANCELLED').length

      return {
        success: true,
        events,
        summary: {
          totalEvents: events.length,
          realizedCount,
          plannedCount,
          cancelledCount,
          dossierCount,
        },
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        events: [],
        summary: {
          totalEvents: 0,
          realizedCount: 0,
          plannedCount: 0,
          cancelledCount: 0,
          dossierCount: 0,
        },
      }
    }
  })

  ipcMain.handle('calendar:export-ics', async (_event, req: CalendarExportRequest) => {
    try {
      const { events, dossierCount, firstDosyaNo } = buildFilteredEventsForRequest(req)
      if (events.length === 0) {
        return {
          success: false,
          canceled: false,
          error: 'Seçilen kriterlere uygun takvim etkinliği bulunamadı.',
        }
      }

      const icsContent = generateIcsCalendar(events, {
        calName: req.calName || 'TEMİN 360 Doğrudan Temin Takvimi',
      })

      const today = new Date().toISOString().slice(0, 10)
      const defaultFileName =
        dossierCount === 1 && firstDosyaNo
          ? `temin360-${sanitizeFileToken(firstDosyaNo)}.ics`
          : `temin360-takvim-${today}.ics`

      const mainWindow = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0]
      const saveResult = await dialog.showSaveDialog(mainWindow, {
        title: 'Takvim Dosyası (.ics) Olarak Kaydet',
        defaultPath: defaultFileName,
        filters: [{ name: 'iCalendar Dosyası (*.ics)', extensions: ['ics'] }],
      })

      if (saveResult.canceled || !saveResult.filePath) {
        return { success: false, canceled: true }
      }

      await fs.writeFile(saveResult.filePath, icsContent, 'utf8')

      return {
        success: true,
        canceled: false,
        filePath: saveResult.filePath,
        eventCount: events.length,
      }
    } catch (error) {
      return {
        success: false,
        canceled: false,
        error: error instanceof Error ? error.message : String(error),
      }
    }
  })
}
