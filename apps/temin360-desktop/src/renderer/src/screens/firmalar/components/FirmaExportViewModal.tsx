import React, { useEffect, useMemo, useState } from 'react'
import {
  Check,
  Code2,
  Contact,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Table2
} from 'lucide-react'
import { Modal } from '../../../components/ui/Modal'
import { Button } from '../../../components/ui/Button'
import { exportService } from '../../../services/export/exportPlatform'
import { firmaOdsMapper, firmVCardMapper } from '../../../services/export/mappers/TeminExportMappers'
import { cn } from '../../../utils/cn'

type ExportPreviewFormat = 'vcard' | 'csv' | 'json' | 'ods'

interface FirmaExportViewModalProps {
  isOpen: boolean
  onClose: () => void
  firms: any[]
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

export function FirmaExportViewModal({
  isOpen,
  onClose,
  firms
}: FirmaExportViewModalProps): React.JSX.Element {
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

  const tabularRows = useMemo(
    () =>
      firms.map((f) => ({
        firma_kodu: f.firma_kodu || '',
        unvan: f.unvan || '',
        vergi_no: f.vergi_no || '',
        vergi_dairesi: f.vergi_dairesi || '',
        ilgili_adi: f.ilgili_adi || '',
        telefon: f.telefon || '',
        email: f.email || '',
        il: f.il || '',
        ilce: f.ilce || '',
        adres: f.adres || ''
      })),
    [firms]
  )

  const odsSheet = useMemo(() => firmaOdsMapper.map(firms as any), [firms])

  const buildExportRequest = (fmt: ExportPreviewFormat) => {
    if (fmt === 'vcard') {
      return {
        format: 'vcard' as const,
        data: firms.map((f) => firmVCardMapper.map(f)),
        options: {
          version: '4.0' as const,
          fileNameBase: 'firmalar-iletisim',
          sourceModule: 'temin360.firmalar'
        }
      }
    }
    if (fmt === 'csv') {
      return {
        format: 'csv' as const,
        data: tabularRows,
        options: {
          fileNameBase: 'firmalar-listesi',
          sourceModule: 'temin360.firmalar'
        }
      }
    }
    if (fmt === 'json') {
      return {
        format: 'json' as const,
        data: tabularRows,
        options: {
          fileNameBase: 'firmalar-listesi',
          sourceModule: 'temin360.firmalar'
        }
      }
    }
    return {
      format: 'ods' as const,
      data: odsSheet,
      options: {
        fileNameBase: 'firmalar-listesi',
        sourceModule: 'temin360.firmalar'
      }
    }
  }

  useEffect(() => {
    if (!isOpen) return
    let cancelled = false
    setIsGenerating(true)
    setPreviewError(null)
    setCopied(false)

    const req = buildExportRequest(selectedFormat)
    exportService
      .export(req as any)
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
        if (typeof content === 'string') {
          setPreviewText(content)
        } else {
          setPreviewText('')
        }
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
  }, [isOpen, selectedFormat, tabularRows, odsSheet])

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
      const req = buildExportRequest(selectedFormat)
      const res = await exportService.exportAndDeliver(req as any)
      if (!res.success) {
        setPreviewError(res.error.message)
      }
    } finally {
      setIsExporting(false)
    }
  }

  const activeMeta = FORMAT_TABS.find((t) => t.id === selectedFormat)!

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Firma Dışa Aktarım & Format Önizleme"
      description={`${firms.length} adet listelenen firmayı farklı dosya formatlarında önizleyin ve dışa aktarın.`}
      className="max-w-5xl"
    >
      <div className="space-y-4">
        {/* Format Seçim Kartları */}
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

        {/* Üst Bilgi & Aksiyon Çubuğu */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-300">
            <FileText className="w-4 h-4 text-blue-500 shrink-0" />
            <span className="font-mono font-semibold">
              {artifactInfo?.fileName || `firmalar${activeMeta.ext}`}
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

          <div className="flex items-center gap-2">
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
              disabled={isExporting || firms.length === 0}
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

        {/* Canlı Önizleme Alanı */}
        <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-950 max-h-[380px] overflow-auto">
          {isGenerating ? (
            <div className="p-10 text-center text-xs text-slate-400 animate-pulse">
              Format önizlemesi hazırlanıyor...
            </div>
          ) : selectedFormat === 'ods' ? (
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 dark:bg-slate-900 sticky top-0 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  {(odsSheet.columns || []).map((col: any, idx: number) => (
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
                {(odsSheet.rows || []).slice(0, 50).map((row: any, rIdx: number) => (
                  <tr key={rIdx} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                    {(odsSheet.columns || []).map((col: any, cIdx: number) => {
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
