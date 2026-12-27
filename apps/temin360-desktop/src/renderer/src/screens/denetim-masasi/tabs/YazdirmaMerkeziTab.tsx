import React, { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Eye,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Trash2
} from 'lucide-react'
import {
  printerPreferenceService,
  type LocalPrinterSettings,
  type OSPrinterInfo,
  type PrintJobRecord
} from '../../../services/print/PrinterPreferenceService'
import type { DocumentPresetV2 } from '../../../services/print/DocumentPackageService'
import { CURRENT_APP_VERSION, usePrintQueueStore } from '../../../store/printQueueStore'
import { dialogs } from '@renderer/components/ui/alertDialogContext'

interface BatchRowItem {
  rowId: string
  templateCode: string
  belgeAdi: string
  selected: boolean
  alici: string
  belgeAdedi: number
  isManual?: boolean
  settings: LocalPrinterSettings
}

interface YazdirmaMerkeziTabProps {
  activeDosyaId: number | null
  sablons: any[]
  packages: DocumentPresetV2[]
  invitedFirmsCount: number
  renderSablonHtml: (sablon: any) => string
  onPreviewSablon: (sablon: any) => void
  onJobHistoryChange: (next: PrintJobRecord[]) => void
}

export const YazdirmaMerkeziTab: React.FC<YazdirmaMerkeziTabProps> = ({
  activeDosyaId,
  sablons,
  packages,
  invitedFirmsCount,
  renderSablonHtml,
  onPreviewSablon,
  onJobHistoryChange
}) => {
  const [printers, setPrinters] = useState<OSPrinterInfo[]>([])
  const [globalPrefs, setGlobalPrefs] = useState<LocalPrinterSettings>(() =>
    printerPreferenceService.getGlobalDefault()
  )
  const [profiles] = useState(() => printerPreferenceService.getProfiles())
  const [selectedPkgId, setSelectedPkgId] = useState(packages[0]?.id || '')
  const [rows, setRows] = useState<BatchRowItem[]>([])
  const [manualSablonCode, setManualSablonCode] = useState('')
  const [manualAlici, setManualAlici] = useState('Dosya Arşivi')
  const [manualCopies, setManualCopies] = useState(1)
  const [isPrinting, setIsPrinting] = useState(false)
  const [jobResults, setJobResults] = useState<PrintJobRecord[]>([])

  const loadPrinters = async () => {
    const list = await printerPreferenceService.listOSPrinters()
    setPrinters(list)
  }

  useEffect(() => {
    void loadPrinters()
  }, [])

  useEffect(() => {
    const pkg = packages.find((p) => p.id === selectedPkgId) || packages[0]
    const nextRows: BatchRowItem[] = sablons.slice(0, 15).map((s) => {
      const code = String(s.dosya_adi || '').replace(/\.html$/, '')
      const pkgItem = pkg?.items?.[code]
      const effective = printerPreferenceService.resolveEffectiveSettings(code, pkg?.id)
      const belgeAdedi =
        pkgItem?.docQuantityMode === 'per_firm' ? Math.max(1, invitedFirmsCount || 1) : 1
      return {
        rowId: `pkg_${code}`,
        templateCode: code,
        belgeAdi: s.ad,
        selected: Boolean(pkgItem?.included),
        alici:
          pkgItem?.recipientTarget ||
          (pkgItem?.docQuantityMode === 'per_firm' ? 'İstekli Firmalar' : 'Dosya Arşivi'),
        belgeAdedi,
        settings: {
          ...effective,
          copies: pkgItem?.printCopies || effective.copies || 1
        }
      }
    })
    setRows(nextRows)
  }, [sablons, packages, selectedPkgId, invitedFirmsCount])

  const selectedRows = useMemo(() => rows.filter((r) => r.selected), [rows])
  const totalDocCount = useMemo(
    () => selectedRows.reduce((acc, r) => acc + r.belgeAdedi, 0),
    [selectedRows]
  )
  const totalCopyCount = useMemo(
    () => selectedRows.reduce((acc, r) => acc + r.belgeAdedi * r.settings.copies, 0),
    [selectedRows]
  )

  const resolvedActivePrinter = printerPreferenceService.pickAvailablePrinter(
    printers,
    globalPrefs
  )
  const selectedPrinterObj = printers.find(
    (p) => p.name === resolvedActivePrinter.deviceName
  )
  const caps = selectedPrinterObj?.capabilities

  const saveGlobal = (patch: Partial<LocalPrinterSettings>) => {
    const saved = printerPreferenceService.saveGlobalDefault(patch)
    setGlobalPrefs(saved)
  }

  const updateRow = (idx: number, patch: Partial<BatchRowItem>) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)))
  }

  const updateRowSettings = (idx: number, patch: Partial<LocalPrinterSettings>) => {
    setRows((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, settings: { ...r.settings, ...patch } } : r))
    )
  }

  const moveRow = (idx: number, dir: -1 | 1) => {
    const target = idx + dir
    if (target < 0 || target >= rows.length) return
    setRows((prev) => {
      const copy = [...prev]
      const tmp = copy[idx]
      copy[idx] = copy[target]
      copy[target] = tmp
      return copy
    })
  }

  const handleAddManualRow = () => {
    const targetCode =
      manualSablonCode ||
      String(sablons[0]?.dosya_adi || '').replace(/\.html$/, '')
    if (!targetCode) return
    const sablon = sablons.find(
      (s) => String(s.dosya_adi || '').replace(/\.html$/, '') === targetCode
    )
    const effective = printerPreferenceService.resolveEffectiveSettings(
      targetCode,
      selectedPkgId || undefined
    )
    setRows((prev) => [
      {
        rowId: `man_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        templateCode: targetCode,
        belgeAdi: sablon?.ad || targetCode,
        selected: true,
        alici: manualAlici.trim() || 'Dosya Arşivi',
        belgeAdedi: 1,
        isManual: true,
        settings: {
          ...effective,
          copies: Math.max(1, manualCopies || 1)
        }
      },
      ...prev
    ])
  }

  const removeRow = (rowId: string) => {
    setRows((prev) => prev.filter((r) => r.rowId !== rowId))
  }

  const handlePrintSingleRow = async (row: BatchRowItem) => {
    setIsPrinting(true)
    try {
      const sablon = sablons.find(
        (s) => String(s.dosya_adi || '').replace(/\.html$/, '') === row.templateCode
      )
      const html = sablon ? renderSablonHtml(sablon) : `<h1>${row.belgeAdi}</h1>`
      const job = await printerPreferenceService.dispatchPrintJob({
        html,
        dosyaId: activeDosyaId,
        templateCode: row.templateCode,
        belgeAdi: row.belgeAdi,
        alici: row.alici,
        settings: row.settings,
        availablePrinters: printers
      })
      if (job.durum === 'spooler_submitted' && activeDosyaId) {
        usePrintQueueStore.getState().markAsPrinted(activeDosyaId, row.templateCode, CURRENT_APP_VERSION, {
          pageSize: row.settings.pageSize,
          orientation: row.settings.orientation,
          copies: row.settings.copies,
          printBackground: row.settings.printBackground,
          scale: row.settings.scaleFactor
        })
      }
      setJobResults((prev) => [job, ...prev])
      onJobHistoryChange(printerPreferenceService.getJobHistory())
    } finally {
      setIsPrinting(false)
    }
  }

  const handleBatchPrint = async () => {
    if (selectedRows.length === 0) return
    setIsPrinting(true)
    const results: PrintJobRecord[] = []
    try {
      for (const row of selectedRows) {
        const sablon = sablons.find(
          (s) => String(s.dosya_adi || '').replace(/\.html$/, '') === row.templateCode
        )
        const html = sablon ? renderSablonHtml(sablon) : `<h1>${row.belgeAdi}</h1>`
        const job = await printerPreferenceService.dispatchPrintJob({
          html,
          dosyaId: activeDosyaId,
          templateCode: row.templateCode,
          belgeAdi: row.belgeAdi,
          alici: row.alici,
          settings: row.settings,
          availablePrinters: printers
        })
        if (job.durum === 'spooler_submitted' && activeDosyaId) {
          usePrintQueueStore.getState().markAsPrinted(activeDosyaId, row.templateCode, CURRENT_APP_VERSION, {
            pageSize: row.settings.pageSize,
            orientation: row.settings.orientation,
            copies: row.settings.copies,
            printBackground: row.settings.printBackground,
            scale: row.settings.scaleFactor
          })
        }
        results.push(job)
      }
      setJobResults(results)
      onJobHistoryChange(printerPreferenceService.getJobHistory())
    } finally {
      setIsPrinting(false)
    }
  }

  const handleReprint = async (failedJob: PrintJobRecord) => {
    const ok = await dialogs.confirm({
      message: `"${failedJob.belgeAdi}" yeniden yazdırılacak. Mükerrer çıktı oluşabileceğini onaylıyor musunuz?`,
      variant: 'warning'
    })
    if (!ok) return
    const sablon = sablons.find(
      (s) => String(s.dosya_adi || '').replace(/\.html$/, '') === failedJob.templateCode
    )
    const html = sablon ? renderSablonHtml(sablon) : `<h1>${failedJob.belgeAdi}</h1>`
    const retried = await printerPreferenceService.dispatchPrintJob({
      html,
      dosyaId: failedJob.dosyaId,
      templateCode: failedJob.templateCode,
      belgeAdi: failedJob.belgeAdi,
      alici: failedJob.alici,
      settings: failedJob.ayarlar,
      reprintOfJobId: failedJob.jobId
    })
    if (retried.durum === 'spooler_submitted' && failedJob.dosyaId) {
      usePrintQueueStore.getState().markAsPrinted(failedJob.dosyaId, failedJob.templateCode, CURRENT_APP_VERSION, {
        pageSize: failedJob.ayarlar.pageSize,
        orientation: failedJob.ayarlar.orientation,
        copies: failedJob.ayarlar.copies,
        printBackground: failedJob.ayarlar.printBackground,
        scale: failedJob.ayarlar.scaleFactor
      })
    }
    setJobResults((prev) => [retried, ...prev])
    onJobHistoryChange(printerPreferenceService.getJobHistory())
  }

  return (
    <div className="space-y-5">
      {/* Bilgisayar & Kullanıcı Yerel Yazıcı Tercihleri */}
      <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
              Yerel Bilgisayar &amp; Kullanıcı Yazıcı Tercihleri
            </h3>
            <p className="text-[11px] text-slate-500">
              Bu ayarlar yalnızca bu bilgisayara özeldir; .temin dosyalarına veya başka
              bilgisayarlara taşınmaz.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadPrinters()}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Yazıcıları Yenile ({printers.length})</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs">
          <div className="col-span-2 sm:col-span-3">
            <label className="block text-slate-500 mb-1">
              1. Tercih Yazıcı (Birincil)
            </label>
            <select
              value={globalPrefs.deviceName || ''}
              onChange={(e) => saveGlobal({ deviceName: e.target.value || undefined })}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="">İşletim Sistemi Varsayılanı</option>
              {printers.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.displayName || p.name} {p.isDefault ? '(Varsayılan)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-2 sm:col-span-3">
            <label className="block text-slate-500 mb-1">
              2. Tercih Yazıcı (Yedek — Ortamda 1. Yoksa)
            </label>
            <select
              value={globalPrefs.fallbackDeviceName || ''}
              onChange={(e) =>
                saveGlobal({ fallbackDeviceName: e.target.value || undefined })
              }
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="">İşletim Sistemi Varsayılanı</option>
              {printers.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.displayName || p.name} {p.isDefault ? '(Varsayılan)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-2 sm:col-span-6 text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-2">
            <span>Bu ortamda aktif kullanılacak yazıcı:</span>
            <span className="font-bold text-blue-700 dark:text-blue-300">
              {resolvedActivePrinter.deviceName || 'Sistem Varsayılanı'}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                resolvedActivePrinter.usedFallback === 'primary'
                  ? 'bg-emerald-50 text-emerald-700'
                  : resolvedActivePrinter.usedFallback === 'secondary'
                    ? 'bg-amber-50 text-amber-700'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {resolvedActivePrinter.usedFallback === 'primary'
                ? '1. Tercih'
                : resolvedActivePrinter.usedFallback === 'secondary'
                  ? '2. Tercih (Yedek)'
                  : 'OS Varsayılanı'}
            </span>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Kağıt Boyutu</label>
            <select
              value={globalPrefs.pageSize}
              onChange={(e) => saveGlobal({ pageSize: e.target.value as any })}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="A4">A4</option>
              <option value="A3">A3</option>
              <option value="Letter">Letter</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Sayfa Yönü</label>
            <select
              value={globalPrefs.orientation}
              onChange={(e) => saveGlobal({ orientation: e.target.value as any })}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="portrait">Dikey</option>
              <option value="landscape">Yatay</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Renk</label>
            <select
              value={globalPrefs.color ? 'color' : 'bw'}
              disabled={caps?.supportsColor === false}
              onChange={(e) => saveGlobal({ color: e.target.value === 'color' })}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 disabled:opacity-50"
            >
              <option value="bw">Siyah-Beyaz</option>
              <option value="color">Renkli</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Çift Taraflı</label>
            <select
              value={globalPrefs.duplexMode}
              disabled={caps?.supportsDuplex === false}
              onChange={(e) => saveGlobal({ duplexMode: e.target.value as any })}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 disabled:opacity-50"
            >
              <option value="simplex">Tek Taraflı</option>
              <option value="longEdge">Çift (Uzun Kenar)</option>
              <option value="shortEdge">Çift (Kısa Kenar)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tek Tıkla Toplu Yazdırma Merkezi */}
      <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
              Tek Tıkla Toplu Yazdırma Merkezi
            </h3>
            <select
              value={selectedPkgId}
              onChange={(e) => setSelectedPkgId(e.target.value)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
            >
              {packages.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              Seçili: <strong>{selectedRows.length}</strong> şablon ·{' '}
              <strong>{totalDocCount}</strong> belge · <strong>{totalCopyCount}</strong> toplam
              nüsha
            </span>
            <button
              type="button"
              disabled={isPrinting || selectedRows.length === 0}
              onClick={() => void handleBatchPrint()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer disabled:opacity-40"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isPrinting ? 'Gönderiliyor...' : 'Seçilileri Yazdır'}</span>
            </button>
          </div>
        </div>

        {/* Elle Belge Ekle */}
        <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-slate-600 dark:text-slate-300 shrink-0">
            Elle Ekle:
          </span>
          <select
            value={manualSablonCode}
            onChange={(e) => setManualSablonCode(e.target.value)}
            className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {sablons.map((s) => {
              const code = String(s.dosya_adi || '').replace(/\.html$/, '')
              return (
                <option key={s.id || code} value={code}>
                  {s.ad || code}
                </option>
              )
            })}
          </select>
          <input
            type="text"
            value={manualAlici}
            onChange={(e) => setManualAlici(e.target.value)}
            placeholder="Alıcı..."
            className="w-40 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
          <input
            type="number"
            min={1}
            max={20}
            value={manualCopies}
            onChange={(e) => setManualCopies(Math.max(1, Number(e.target.value) || 1))}
            className="w-16 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
            title="Nüsha sayısı"
          />
          <button
            type="button"
            onClick={handleAddManualRow}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Listeye Ekle</span>
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 font-bold">
              <tr>
                <th className="p-2.5">Sıra / Seç</th>
                <th className="p-2.5">Belge</th>
                <th className="p-2.5">Alıcı / Adet</th>
                <th className="p-2.5">Yazıcı &amp; Profil</th>
                <th className="p-2.5">Nüsha</th>
                <th className="p-2.5">Yön / Boyut</th>
                <th className="p-2.5">Renk</th>
                <th className="p-2.5 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((r, idx) => (
                <tr key={r.rowId}>
                  <td className="p-2.5 flex items-center gap-1">
                    <input
                      type="checkbox"
                      checked={r.selected}
                      onChange={(e) => updateRow(idx, { selected: e.target.checked })}
                    />
                    <button
                      type="button"
                      onClick={() => moveRow(idx, -1)}
                      className="p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveRow(idx, 1)}
                      className="p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </td>
                  <td className="p-2.5 font-semibold">{r.belgeAdi}</td>
                  <td className="p-2.5 text-slate-500">
                    {r.alici} ({r.belgeAdedi} belge)
                  </td>
                  <td className="p-2.5">
                    <select
                      value=""
                      onChange={(e) => {
                        const prof = profiles.find((p) => p.id === e.target.value)
                        if (prof) updateRowSettings(idx, prof.settings)
                      }}
                      className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px]"
                    >
                      <option value="">Profil Uygula...</option>
                      {profiles.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-2.5">
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={r.settings.copies}
                      onChange={(e) =>
                        updateRowSettings(idx, {
                          copies: Math.max(1, Number(e.target.value) || 1)
                        })
                      }
                      className="w-14 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                    />
                  </td>
                  <td className="p-2.5 space-x-1">
                    <select
                      value={r.settings.orientation}
                      onChange={(e) =>
                        updateRowSettings(idx, { orientation: e.target.value as any })
                      }
                      className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px]"
                    >
                      <option value="portrait">Dikey</option>
                      <option value="landscape">Yatay</option>
                    </select>
                    <select
                      value={r.settings.pageSize}
                      onChange={(e) => updateRowSettings(idx, { pageSize: e.target.value as any })}
                      className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px]"
                    >
                      <option value="A4">A4</option>
                      <option value="A3">A3</option>
                    </select>
                  </td>
                  <td className="p-2.5">
                    <select
                      value={r.settings.color ? 'color' : 'bw'}
                      onChange={(e) =>
                        updateRowSettings(idx, { color: e.target.value === 'color' })
                      }
                      className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px]"
                    >
                      <option value="bw">Siyah-Beyaz</option>
                      <option value="color">Renkli</option>
                    </select>
                  </td>
                  <td className="p-2.5 text-right whitespace-nowrap space-x-1">
                    <button
                      type="button"
                      disabled={isPrinting}
                      title="Bu belgeyi tek başına yazdır (1./2. tercih uyumlu)"
                      onClick={() => void handlePrintSingleRow(r)}
                      className="p-1 rounded hover:bg-emerald-50 text-emerald-600 cursor-pointer disabled:opacity-40"
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Önizle"
                      onClick={() => {
                        const sablon = sablons.find(
                          (s) =>
                            String(s.dosya_adi || '').replace(/\.html$/, '') === r.templateCode
                        )
                        if (sablon) onPreviewSablon(sablon)
                      }}
                      className="p-1 rounded hover:bg-slate-100 text-blue-600 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Satırı kaldır"
                      onClick={() => removeRow(r.rowId)}
                      className="p-1 rounded hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {jobResults.length > 0 && (
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
            <div className="font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
              <span>
                Son Toplu Yazdırma Sonuçları (Not: Spooler’a iletim fiziksel kağıt çıkışını
                garanti etmez)
              </span>
            </div>
            {jobResults.map((j) => (
              <div key={j.jobId} className="flex items-center justify-between py-1">
                <span>
                  {j.belgeAdi} ({j.nusha} nüsha) → {j.yazici}
                </span>
                <div className="flex items-center gap-2">
                  <span
                    className={`font-bold ${
                      j.durum === 'spooler_submitted' ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {j.durum === 'spooler_submitted'
                      ? 'Spooler’a İletildi'
                      : `Başarısız: ${j.hataAciklamasi || ''}`}
                  </span>
                  {j.durum === 'failed' && (
                    <button
                      type="button"
                      onClick={() => void handleReprint(j)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Yeniden Yazdır</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
