import React from 'react'
import {
  Building2,
  Copy,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  Globe,
  LayoutPanelLeft,
  Lock,
  Printer,
  RefreshCw,
  Save,
  Unlock,
  ZoomIn,
  ZoomOut
} from 'lucide-react'
import type { DocumentEditorState, EditorPageMargins } from '../types/editor.types'
import { EDITOR_MARGIN_PRESETS, detectMarginPreset } from '../utils/pageMargins'
import { RibbonGroup } from './EditorRibbonPrimitives'
import {
  ribbonActionBtn,
  ribbonIconBtn,
  type EditorToolbarDocumentBridge
} from '../utils/ribbonStyles'

export function DosyaRibbonPanel({
  readOnly,
  canSave,
  onTriggerSave,
  bridge
}: {
  readOnly: boolean
  canSave: boolean
  onTriggerSave: () => void
  bridge?: EditorToolbarDocumentBridge
}): React.JSX.Element {
  return (
    <div className="flex items-stretch overflow-x-auto px-3 py-1.5">
      <RibbonGroup label="Kayıt & Sürüm">
        <button
          type="button"
          className={ribbonActionBtn(canSave)}
          disabled={readOnly || !canSave}
          onClick={onTriggerSave}
          title="Değişiklikleri kaydet"
        >
          <Save className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
          <span>Kaydet</span>
        </button>
        {bridge?.onRefreshFromDb && (
          <button
            type="button"
            className={ribbonActionBtn()}
            onClick={() => void bridge.onRefreshFromDb?.()}
            title="Veritabanından taze veriyi yeniden yükle"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Yenile</span>
          </button>
        )}
        {bridge?.onCreateCopy && (
          <button
            type="button"
            className={ribbonActionBtn()}
            onClick={() => void bridge.onCreateCopy?.()}
            title="Bu belgenin bağımsız bir kopyasını oluştur"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Kopya Oluştur</span>
          </button>
        )}
        {bridge?.onToggleLock && (
          <button
            type="button"
            className={ribbonActionBtn(Boolean(bridge.isLocked))}
            onClick={() => void bridge.onToggleLock?.()}
            title={bridge.isLocked ? 'Belge kilidini aç' : 'Belgeyi kilitle'}
          >
            {bridge.isLocked ? (
              <Lock className="h-3.5 w-3.5 text-amber-600" />
            ) : (
              <Unlock className="h-3.5 w-3.5" />
            )}
            <span>{bridge.isLocked ? 'Kilitli' : 'Kilitle'}</span>
          </button>
        )}
      </RibbonGroup>

      <RibbonGroup label="Dışa Aktar & Yazdır">
        {bridge?.onExportPdf && (
          <button
            type="button"
            className={ribbonActionBtn()}
            onClick={() => void bridge.onExportPdf?.()}
            title="A4 PDF olarak dışa aktar"
          >
            <Download className="h-3.5 w-3.5 text-rose-600" />
            <span>PDF İndir</span>
          </button>
        )}
        {bridge?.onExportDocx && (
          <button
            type="button"
            className={ribbonActionBtn()}
            onClick={() => void bridge.onExportDocx?.()}
            title="Word (.docx) olarak dışa aktar"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-blue-600" />
            <span>Word (.docx)</span>
          </button>
        )}
        {bridge?.onOpenPdfInNewTab && (
          <button
            type="button"
            className={ribbonActionBtn()}
            onClick={() => void bridge.onOpenPdfInNewTab?.()}
            title="PDF çıktısını önizle"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>PDF Önizle</span>
          </button>
        )}
        {bridge?.onPrint && (
          <button
            type="button"
            className={ribbonActionBtn()}
            disabled={Boolean(bridge.isPrinting)}
            onClick={() => void bridge.onPrint?.()}
            title="Belgeyi yazdır"
          >
            <Printer className="h-3.5 w-3.5 text-emerald-600" />
            <span>{bridge.isPrinting ? 'Yazdırılıyor...' : 'Yazdır'}</span>
          </button>
        )}
      </RibbonGroup>
    </div>
  )
}

export function SayfaDuzeniRibbonPanel({
  editor,
  bridge
}: {
  editor: DocumentEditorState
  bridge?: EditorToolbarDocumentBridge
}): React.JSX.Element {
  const { page, pageActions } = editor
  const activePreset = detectMarginPreset(page.margins)
  const sides: Array<{ key: keyof EditorPageMargins; label: string }> = [
    { key: 'top', label: 'Üst' },
    { key: 'right', label: 'Sağ' },
    { key: 'bottom', label: 'Alt' },
    { key: 'left', label: 'Sol' }
  ]

  return (
    <div className="flex items-stretch overflow-x-auto px-3 py-1.5">
      <RibbonGroup label="Kenar Boşluğu Şablonları">
        {EDITOR_MARGIN_PRESETS.map((preset) => (
          <button
            key={preset.id}
            type="button"
            className={ribbonActionBtn(activePreset === preset.id)}
            onClick={() => pageActions.applyMarginPreset(preset.id)}
            title={preset.description}
          >
            <span>{preset.label}</span>
          </button>
        ))}
      </RibbonGroup>

      <RibbonGroup label="Özel Kenar (mm)">
        {sides.map(({ key, label }) => (
          <label
            key={key}
            className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200/80 bg-slate-50 px-1.5 text-[10px] font-bold text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          >
            <span>{label}</span>
            <input
              type="number"
              min={0}
              max={50}
              value={page.margins[key]}
              aria-label={`${label} kenar boşluğu (mm)`}
              onChange={(e) => pageActions.setMarginSide(key, Number(e.target.value))}
              className="w-9 bg-transparent text-right font-mono text-[11px] font-bold text-slate-800 outline-none dark:text-slate-100"
            />
          </label>
        ))}
      </RibbonGroup>

      {(bridge?.onChangeOrientation || bridge?.onChangeKurumIci) && (
        <RibbonGroup label="Sayfa & Evrak Yapısı">
          {bridge.onChangeOrientation && (
            <>
              <button
                type="button"
                className={ribbonActionBtn((bridge.orientation ?? 'portrait') === 'portrait')}
                onClick={() => bridge.onChangeOrientation?.('portrait')}
                title="A4 Dikey sayfa yönlendirmesi"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Dikey</span>
              </button>
              <button
                type="button"
                className={ribbonActionBtn(bridge.orientation === 'landscape')}
                onClick={() => bridge.onChangeOrientation?.('landscape')}
                title="A4 Yatay sayfa yönlendirmesi"
              >
                <FileText className="h-3.5 w-3.5 rotate-90" />
                <span>Yatay</span>
              </button>
            </>
          )}
          {bridge.onChangeKurumIci && (
            <button
              type="button"
              className={ribbonActionBtn(bridge.kurumIci !== false)}
              onClick={() => bridge.onChangeKurumIci?.(bridge.kurumIci === false)}
              title="Kurum İçi / Kurum Dışı iletişim alt bilgisi geçişi"
            >
              {bridge.kurumIci !== false ? (
                <Building2 className="h-3.5 w-3.5 text-blue-600" />
              ) : (
                <Globe className="h-3.5 w-3.5 text-emerald-600" />
              )}
              <span>{bridge.kurumIci !== false ? 'Kurum İçi' : 'Kurum Dışı'}</span>
            </button>
          )}
        </RibbonGroup>
      )}
    </div>
  )
}

export function GorunumRibbonPanel({
  editor,
  bridge
}: {
  editor: DocumentEditorState
  bridge?: EditorToolbarDocumentBridge
}): React.JSX.Element {
  const { page, pageActions } = editor
  const zoomPresets = [75, 100, 125, 150]

  return (
    <div className="flex items-stretch overflow-x-auto px-3 py-1.5">
      <RibbonGroup label="Yakınlaştırma">
        <button
          type="button"
          className={ribbonIconBtn()}
          onClick={() => pageActions.setZoom(page.zoom - 10)}
          title="Uzaklaştır (%10)"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-11 text-center font-mono text-[11px] font-bold text-slate-700 dark:text-slate-200">
          %{page.zoom}
        </span>
        <button
          type="button"
          className={ribbonIconBtn()}
          onClick={() => pageActions.setZoom(page.zoom + 10)}
          title="Yakınlaştır (%10)"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        {zoomPresets.map((z) => (
          <button
            key={z}
            type="button"
            className={ribbonActionBtn(page.zoom === z)}
            onClick={() => pageActions.setZoom(z)}
          >
            %{z}
          </button>
        ))}
      </RibbonGroup>

      {(bridge?.onToggleSidebar || bridge?.onToggleEditingMode) && (
        <RibbonGroup label="Paneller & Mod">
          {bridge.onToggleSidebar && (
            <button
              type="button"
              className={ribbonActionBtn(Boolean(bridge.sidebarOpen))}
              onClick={bridge.onToggleSidebar}
              title="Sol Belge & Süreç Panelini göster/gizle"
            >
              <LayoutPanelLeft className="h-3.5 w-3.5" />
              <span>{bridge.sidebarOpen ? 'Sol Panel Açık' : 'Sol Paneli Aç'}</span>
            </button>
          )}
          {bridge.onToggleEditingMode && (
            <button
              type="button"
              className={ribbonActionBtn(Boolean(bridge.isEditingMode))}
              onClick={bridge.onToggleEditingMode}
              title="Belge üstü düzenleme modunu değiştir"
            >
              {bridge.isEditingMode ? (
                <Edit3 className="h-3.5 w-3.5 text-amber-600" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
              <span>{bridge.isEditingMode ? 'Düzenleme Açık' : 'Önizleme Modu'}</span>
            </button>
          )}
        </RibbonGroup>
      )}
    </div>
  )
}
