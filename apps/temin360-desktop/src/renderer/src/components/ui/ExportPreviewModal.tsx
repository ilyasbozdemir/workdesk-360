import React, { useEffect, useRef, useState } from 'react'
import {
  Check,
  Code2,
  Contact,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Plus,
  Table2,
  Upload,
  X
} from 'lucide-react'
import { Modal } from './Modal'
import { Button } from './Button'
import { exportService } from '../../services/export/exportPlatform'
import { cn } from '../../utils/cn'

export type ExportPreviewFormat = 'vcard' | 'csv' | 'json' | 'ods'

export interface ExportPreviewSourceConfig {
  fileNameBase: string
  sourceModule: string
  vcardData: unknown
  tabularRows: Record<string, unknown>[]
  odsSheet: { columns?: any[]; rows?: any[] } & Record<string, unknown>
}

interface ExportPreviewModalProps {
  isOpen: boolean
  onClose: () => void
  title: string
  description: string
  config: ExportPreviewSourceConfig
  onImportRecords?: (rows: Record<string, string>[]) => Promise<void> | void
  importLabel?: string
}

const FORMAT_TABS: Array<{
  id: ExportPreviewFormat
  label: string
  ext: string
  description: string
  icon: React.ComponentType<{ className?: string }>
}> = [
  {
    id: 'vcard',
    label: 'vCard 4.0',
    ext: '.vcf',
    description: 'Telefon, rehber ve e-posta istemcileri için standart kişi kartları',
    icon: Contact
  },
  {
    id: 'csv',
    label: 'CSV Tablo',
    ext: '.csv',
    description: 'Excel ve veri sistemleri için UTF-8 uyumlu virgülle ayrılmış tablo',
    icon: Table2
  },
  {
    id: 'json',
    label: 'JSON Veri',
    ext: '.json',
    description: 'API, yedekleme ve yazılım entegrasyonları için yapılandırılmış veri',
    icon: Code2
  },
  {
    id: 'ods',
    label: 'OpenDocument',
    ext: '.ods',
    description: 'LibreOffice Calc / açık standart hesap tablosu',
    icon: FileSpreadsheet
  }
]

function parseImportedFileText(fileName: string, text: string): Record<string, string>[] {
  const lower = fileName.toLowerCase()
  const cleanText = text.replace(/^\uFEFF/, '').trim()
  if (!cleanText) return []

  if (lower.endsWith('.json') || cleanText.startsWith('[') || cleanText.startsWith('{')) {
    const parsed = JSON.parse(cleanText)
    const arr = Array.isArray(parsed) ? parsed : [parsed]
    return arr
      .filter((r) => r && typeof r === 'object')
      .map((r) => {
        const out: Record<string, string> = {}
        Object.entries(r).forEach(([k, v]) => {
          out[k] = v == null ? '' : String(v)
        })
        return out
      })
  }

  if (lower.endsWith('.vcf') || lower.endsWith('.vcard') || cleanText.includes('BEGIN:VCARD')) {
    const cards = cleanText.split(/BEGIN:VCARD/i).slice(1)
    return cards
      .map((block) => {
        const lines = block.split(/\r?\n/)
        const rec: Record<string, string> = {}
        for (const rawLine of lines) {
          const idx = rawLine.indexOf(':')
          if (idx === -1) continue
          const key = rawLine.slice(0, idx).split(';')[0].trim().toUpperCase()
          const val = rawLine.slice(idx + 1).trim()
          if (!val) continue
          if (key === 'FN') rec.ad_soyad = val
          else if (key === 'TITLE') rec.unvan = val
          else if (key === 'ROLE') rec.gorev = val
          else if (key === 'ORG') rec.birim = val.replace(/;/g, ' ').trim()
          else if (key === 'TEL') rec.telefon = val
          else if (key === 'EMAIL') rec.eposta = val
        }
        return rec
      })
      .filter((r) => Boolean(r.ad_soyad))
  }

  // CSV fallback (; or ,)
  const lines = cleanText.split(/\r?\n/).filter((l) => l.trim().length > 0)
  if (lines.length < 2) return []
  const sep = lines[0].includes(';') ? ';' : ','
  const headers = lines[0].split(sep).map((h) => h.trim().replace(/^"|"$/g, ''))
  return lines.slice(1).map((line) => {
    const vals = line.split(sep).map((v) => v.trim().replace(/^"|"$/g, ''))
    const row: Record<string, string> = {}
    headers.forEach((h, i) => {
      row[h] = vals[i] || ''
    })
    return row
  })
}

export function ExportPreviewModal({
  isOpen,
  onClose,
  title,
  description,
  config,
  onImportRecords,
  importLabel = 'Dosyadan Aç & Ekle'
}: ExportPreviewModalProps): React.JSX.Element {
  const [selectedFormat, setSelectedFormat] = useState<ExportPreviewFormat>('vcard')
  const [previewText, setPreviewText] = useState<string>('')
  const [artifactInfo, setArtifactInfo] = useState<{
    fileName: string
    sizeBytes: number
    recordCount: number
  } | null>(null)
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [copied, setCopied] = useState(false)
  const [importedRows, setImportedRows] = useState<Record<string, string>[] | null>(null)
  const [importedFileName, setImportedFileName] = useState<string>('')
  const [isImporting, setIsImporting] = useState(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const buildRequest = (fmt: ExportPreviewFormat) => {
    if (fmt === 'vcard') {
      return {
        format: 'vcard' as const,
        data: config.vcardData,
        options: {
          version: '4.0' as const,
          fileNameBase: `${config.fileNameBase}-iletisim`,
          sourceModule: config.sourceModule
        }
      }
    }
    if (fmt === 'csv') {
      return {
        format: 'csv' as const,
        data: config.tabularRows,
        options: {
          fileNameBase: config.fileNameBase,
          sourceModule: config.sourceModule
        }
      }
    }
    if (fmt === 'json') {
      return {
        format: 'json' as const,
        data: config.tabularRows,
        options: {
          fileNameBase: config.fileNameBase,
          sourceModule: config.sourceModule
        }
      }
    }
    return {
      format: 'ods' as const,
      data: config.odsSheet,
      options: {
        fileNameBase: config.fileNameBase,
        sourceModule: config.sourceModule
      }
    }
  }

  useEffect(() => {
    if (!isOpen) return
    let cancelled = false
    setIsGenerating(true)
    setPreviewError(null)
    setCopied(false)

    exportService
      .export(buildRequest(selectedFormat) as any)
      .then((res) => {
        if (cancelled) return
        if (!res.success) {
          setPreviewError(res.error.message)
          setPreviewText('')
          setArtifactInfo(null)
          return
        }
        const content = res.data.content
        const byteLen =
          typeof content === 'string'
            ? new TextEncoder().encode(content).length
            : content.byteLength
        setArtifactInfo({
          fileName: res.data.fileName,
          sizeBytes: byteLen,
          recordCount: res.data.recordCount
        })
        setPreviewText(typeof content === 'string' ? content : '')
      })
      .catch((err) => {
        if (!cancelled) {
          setPreviewError(err?.message || 'Önizleme oluşturulamadı.')
        }
      })
      .finally(() => {
        if (!cancelled) setIsGenerating(false)
      })

    return () => {
      cancelled = true
    }
  }, [isOpen, selectedFormat, config])

  const handleCopy = async () => {
    if (!previewText) return
    try {
      await navigator.clipboard.writeText(previewText)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {}
  }

  const handleDownload = async () => {
    setIsExporting(true)
    try {
      const res = await exportService.exportAndDeliver(buildRequest(selectedFormat) as any)
      if (!res.success) {
        setPreviewError(res.error.message)
      }
    } finally {
      setIsExporting(false)
    }
  }

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setPreviewError(null)
    try {
      const text = await file.text()
      const parsed = parseImportedFileText(file.name, text)
      if (parsed.length === 0) {
        setPreviewError('Seçilen dosyada içe aktarılabilecek geçerli kayıt bulunamadı.')
        setImportedRows(null)
        return
      }
      setImportedFileName(file.name)
      setImportedRows(parsed)
    } catch (err: any) {
      setPreviewError(err?.message || 'Dosya okunamadı.')
    }
  }

  const handleConfirmImport = async () => {
    if (!importedRows || !onImportRecords) return
    setIsImporting(true)
    try {
      await onImportRecords(importedRows)
      setImportedRows(null)
      setImportedFileName('')
    } catch (err: any) {
      setPreviewError(err?.message || 'Kayıtlar içe aktarılırken hata oluştu.')
    } finally {
      setIsImporting(false)
    }
  }

  const activeMeta = FORMAT_TABS.find((t) => t.id === selectedFormat)!

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} description={description} className="max-w-5xl">
      <div className="space-y-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {FORMAT_TABS.map((tab) => {
            const Icon = tab.icon
            const isActive = selectedFormat === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedFormat(tab.id)}
                className={cn(
                  'p-3 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-2.5',
                  isActive
                    ? 'bg-blue-50/70 dark:bg-blue-950/40 border-blue-500 ring-1 ring-blue-500/30'
                    : 'bg-slate-50/70 dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                )}
              >
                <div
                  className={cn(
                    'w-8 h-8 rounded-lg flex items-center justify-center shrink-0',
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'bg-white dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700'
                  )}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {tab.label}
                    </span>
                    <span className="text-[10px] font-mono font-semibold text-slate-500 bg-white dark:bg-slate-800 px-1.5 py-0.2 rounded border border-slate-200/70 dark:border-slate-700">
                      {tab.ext}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2 leading-snug">
                    {tab.description}
                  </p>
                </div>
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-300">
            <FileText className="w-4 h-4 text-blue-500 shrink-0" />
            <span className="font-mono font-semibold">
              {artifactInfo?.fileName || `${config.fileNameBase}${activeMeta.ext}`}
            </span>
            {artifactInfo && (
              <>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span>{artifactInfo.recordCount} kayıt</span>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="font-mono text-[11px] text-slate-500">
                  {(artifactInfo.sizeBytes / 1024).toFixed(1)} KB
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {onImportRecords && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".vcf,.vcard,.csv,.json"
                  className="hidden"
                  onChange={handleFileSelected}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-8 px-3 text-xs gap-1.5 rounded-lg border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 hover:bg-emerald-100 dark:bg-emerald-950/40"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{importLabel}</span>
                </Button>
              </>
            )}
            {selectedFormat !== 'ods' && previewText && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopy}
                className="h-8 px-3 text-xs gap-1.5 rounded-lg"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Kopyalandı</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>İçeriği Kopyala</span>
                  </>
                )}
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              disabled={isExporting || config.tabularRows.length === 0}
              onClick={handleDownload}
              className="h-8 px-3.5 text-xs gap-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isExporting ? 'Aktarılıyor...' : `${activeMeta.ext.toUpperCase()} İndir`}</span>
            </Button>
          </div>
        </div>

        {previewError && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300">
            {previewError}
          </div>
        )}

        {importedRows && importedRows.length > 0 && (
          <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                📂 {importedFileName} — {importedRows.length} kayıt bulundu
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  disabled={isImporting}
                  onClick={handleConfirmImport}
                  className="h-7 px-3 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isImporting ? 'Ekleniyor...' : `Listeye Ekle (${importedRows.length})`}</span>
                </Button>
                <button
                  type="button"
                  onClick={() => setImportedRows(null)}
                  className="p-1 text-slate-500 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="max-h-36 overflow-auto rounded-lg border border-emerald-200/70 dark:border-emerald-800/60 bg-white dark:bg-slate-900">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-emerald-50/70 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300">
                  <tr>
                    {Object.keys(importedRows[0]).slice(0, 6).map((k) => (
                      <th key={k} className="px-2.5 py-1.5 font-bold">
                        {k}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {importedRows.slice(0, 20).map((r, i) => (
                    <tr key={i}>
                      {Object.keys(importedRows[0]).slice(0, 6).map((k) => (
                        <td key={k} className="px-2.5 py-1 text-slate-700 dark:text-slate-300 truncate max-w-[180px]">
                          {r[k] || '-'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-950 max-h-[380px] overflow-auto">
          {isGenerating ? (
            <div className="p-10 text-center text-xs text-slate-400 animate-pulse">
              Format önizlemesi hazırlanıyor...
            </div>
          ) : selectedFormat === 'ods' ? (
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 dark:bg-slate-900 sticky top-0 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  {(config.odsSheet.columns || []).map((col: any, idx: number) => (
                    <th
                      key={idx}
                      className="px-3 py-2 font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap"
                    >
                      {typeof col === 'string' ? col : col.header || col.key}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {(config.odsSheet.rows || []).slice(0, 50).map((row: any, rIdx: number) => (
                  <tr key={rIdx} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                    {(config.odsSheet.columns || []).map((col: any, cIdx: number) => {
                      const key = typeof col === 'string' ? col : col.key
                      const val = Array.isArray(row) ? row[cIdx] : row?.[key]
                      return (
                        <td
                          key={cIdx}
                          className="px-3 py-2 text-slate-700 dark:text-slate-300 whitespace-nowrap max-w-[220px] truncate"
                        >
                          {val ?? '-'}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <pre className="p-4 text-[11px] font-mono text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
              {previewText || 'Önizlenecek veri bulunamadı.'}
            </pre>
          )}
        </div>
      </div>
    </Modal>
  )
}
