import React from 'react'
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  CheckSquare,
  Columns3,
  Eraser,
  Image,
  Italic,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Rows3,
  Strikethrough,
  Table2,
  Trash2,
  Underline,
  Undo2
} from 'lucide-react'
import type {
  DocumentEditorState,
  EditorHeadingLevel,
  EditorRibbonTabId,
  EditorTextAlignment
} from '../types/editor.types'
import { RibbonGroup } from './EditorRibbonPrimitives'
import {
  ribbonActionBtn,
  ribbonIconBtn,
  type EditorToolbarDocumentBridge
} from '../utils/ribbonStyles'
import {
  DosyaRibbonPanel,
  GorunumRibbonPanel,
  SayfaDuzeniRibbonPanel
} from './EditorRibbonSecondaryPanels'

export type { EditorToolbarDocumentBridge }

interface RibbonPanelProps {
  activeTab: EditorRibbonTabId
  editor: DocumentEditorState
  readOnly: boolean
  canSave: boolean
  onTriggerSave: () => void
  bridge?: EditorToolbarDocumentBridge
}

function EkleRibbonPanel({
  editor,
  readOnly,
  bridge
}: {
  editor: DocumentEditorState
  readOnly: boolean
  bridge?: EditorToolbarDocumentBridge
}): React.JSX.Element {
  const { formatting, editor: tiptap } = editor

  return (
    <div className="flex items-stretch overflow-x-auto px-3 py-1.5">
      <RibbonGroup label="Tablo Araçları">
        <button
          type="button"
          className={ribbonActionBtn()}
          disabled={readOnly || !tiptap}
          onClick={() => formatting.insertTable?.(3, 3)}
          title="3x3 Tablo ekle"
        >
          <Table2 className="h-3.5 w-3.5 text-emerald-600" />
          <span>Tablo Ekle</span>
        </button>
        <button
          type="button"
          className={ribbonActionBtn()}
          disabled={readOnly || !tiptap}
          onClick={() => formatting.addTableRowAfter?.()}
          title="Altına satır ekle"
        >
          <Rows3 className="h-3.5 w-3.5" />
          <span>+ Satır</span>
        </button>
        <button
          type="button"
          className={ribbonActionBtn()}
          disabled={readOnly || !tiptap}
          onClick={() => formatting.addTableColumnAfter?.()}
          title="Sağına sütun ekle"
        >
          <Columns3 className="h-3.5 w-3.5" />
          <span>+ Sütun</span>
        </button>
        <button
          type="button"
          className={ribbonIconBtn()}
          disabled={readOnly || !tiptap}
          onClick={() => formatting.deleteTableRow?.()}
          title="Aktif satırı sil"
        >
          <Minus className="h-3.5 w-3.5 text-rose-500" />
        </button>
        <button
          type="button"
          className={ribbonIconBtn()}
          disabled={readOnly || !tiptap}
          onClick={() => formatting.deleteTable?.()}
          title="Tabloyu sil"
        >
          <Trash2 className="h-3.5 w-3.5 text-rose-600" />
        </button>
      </RibbonGroup>

      <RibbonGroup label="Ayırıcı">
        <button
          type="button"
          className={ribbonActionBtn()}
          disabled={readOnly || !tiptap}
          onClick={() => formatting.insertHorizontalRule?.()}
          title="Yatay ayırıcı çizgi ekle"
        >
          <Minus className="h-3.5 w-3.5" />
          <span>Yatay Çizgi</span>
        </button>
      </RibbonGroup>

      {(bridge?.supportsLogos || bridge?.supportsOlur) && (
        <RibbonGroup label="Kurumsal Öğeler">
          {bridge.supportsLogos && bridge.onToggleLogoLeft && (
            <button
              type="button"
              className={ribbonActionBtn(Boolean(bridge.showLogoLeft))}
              onClick={bridge.onToggleLogoLeft}
              title="Sol kurum logosunu göster/gizle"
            >
              <Image className="h-3.5 w-3.5" />
              <span>Sol Logo</span>
            </button>
          )}
          {bridge.supportsLogos && bridge.onToggleLogoRight && (
            <button
              type="button"
              className={ribbonActionBtn(Boolean(bridge.showLogoRight))}
              onClick={bridge.onToggleLogoRight}
              title="Sağ kurum logosunu göster/gizle"
            >
              <Image className="h-3.5 w-3.5" />
              <span>Sağ Logo</span>
            </button>
          )}
          {bridge.supportsOlur && bridge.onToggleOlur && (
            <button
              type="button"
              className={ribbonActionBtn(Boolean(bridge.showOlur))}
              onClick={bridge.onToggleOlur}
              title="OLUR onay bloğunu göster/gizle"
            >
              <CheckSquare className="h-3.5 w-3.5" />
              <span>OLUR Bloğu</span>
            </button>
          )}
        </RibbonGroup>
      )}
    </div>
  )
}

function isTiptapReady(tiptap: DocumentEditorState['editor']): boolean {
  return Boolean(
    tiptap &&
      !tiptap.isDestroyed &&
      tiptap.view &&
      !tiptap.view.isDestroyed &&
      (tiptap as unknown as { commandManager?: unknown }).commandManager
  )
}

function safeCanUndo(tiptap: DocumentEditorState['editor']): boolean {
  if (!isTiptapReady(tiptap)) return false
  try {
    return Boolean(tiptap?.can().undo())
  } catch {
    return false
  }
}

function safeCanRedo(tiptap: DocumentEditorState['editor']): boolean {
  if (!isTiptapReady(tiptap)) return false
  try {
    return Boolean(tiptap?.can().redo())
  } catch {
    return false
  }
}

function safeIsActive(
  tiptap: DocumentEditorState['editor'],
  nameOrAttrs: string | Record<string, unknown>,
  attrs?: Record<string, unknown>
): boolean {
  if (!isTiptapReady(tiptap)) return false
  try {
    return typeof nameOrAttrs === 'string'
      ? Boolean(tiptap?.isActive(nameOrAttrs, attrs))
      : Boolean(tiptap?.isActive(nameOrAttrs))
  } catch {
    return false
  }
}

function GirisRibbonPanel({
  editor,
  readOnly
}: {
  editor: DocumentEditorState
  readOnly: boolean
}): React.JSX.Element {
  const { formatting, editor: tiptap } = editor
  const ready = isTiptapReady(tiptap)
  const canUndo = safeCanUndo(tiptap)
  const canRedo = safeCanRedo(tiptap)
  const alignments: Array<{
    value: EditorTextAlignment
    label: string
    icon: React.JSX.Element
  }> = [
    { value: 'left', label: 'Sol', icon: <AlignLeft className="h-3.5 w-3.5" /> },
    { value: 'center', label: 'Orta', icon: <AlignCenter className="h-3.5 w-3.5" /> },
    { value: 'right', label: 'Sağ', icon: <AlignRight className="h-3.5 w-3.5" /> },
    { value: 'justify', label: 'İki yana', icon: <AlignJustify className="h-3.5 w-3.5" /> }
  ]

  const currentStyleValue = safeIsActive(tiptap, 'heading', { level: 1 })
    ? 'h1'
    : safeIsActive(tiptap, 'heading', { level: 2 })
      ? 'h2'
      : safeIsActive(tiptap, 'heading', { level: 3 })
        ? 'h3'
        : 'p'

  const handleStyleChange = (val: string): void => {
    if (val === 'p') {
      formatting.setParagraph?.()
      return
    }
    const level = Number(val.replace('h', '')) as EditorHeadingLevel
    formatting.setHeading?.(level)
  }

  return (
    <div className="flex items-stretch overflow-x-auto px-3 py-1.5">
      <RibbonGroup label="Geçmiş">
        <button
          type="button"
          className={ribbonIconBtn()}
          title="Geri al"
          disabled={readOnly || !canUndo}
          onClick={formatting.undo}
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          className={ribbonIconBtn()}
          title="Yinele"
          disabled={readOnly || !canRedo}
          onClick={formatting.redo}
        >
          <Redo2 className="h-3.5 w-3.5" />
        </button>
      </RibbonGroup>

      <RibbonGroup label="Yazı Tipi & Stil">
        <select
          aria-label="Metin stili"
          disabled={readOnly || !ready}
          value={currentStyleValue}
          onChange={(e) => handleStyleChange(e.target.value)}
          className="h-7 rounded-md border border-slate-200/90 bg-slate-50 px-2 text-[11px] font-semibold text-slate-700 outline-none hover:bg-slate-100 disabled:opacity-40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="p">Normal Metin</option>
          <option value="h1">Başlık 1</option>
          <option value="h2">Başlık 2</option>
          <option value="h3">Başlık 3</option>
        </select>
        <button
          type="button"
          className={ribbonIconBtn(safeIsActive(tiptap, 'bold'))}
          title="Kalın"
          disabled={readOnly || !ready}
          onClick={formatting.toggleBold}
        >
          <Bold className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          className={ribbonIconBtn(safeIsActive(tiptap, 'italic'))}
          title="İtalik"
          disabled={readOnly || !ready}
          onClick={formatting.toggleItalic}
        >
          <Italic className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          className={ribbonIconBtn(safeIsActive(tiptap, 'underline'))}
          title="Altı çizili"
          disabled={readOnly || !ready}
          onClick={formatting.toggleUnderline}
        >
          <Underline className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          className={ribbonIconBtn(safeIsActive(tiptap, 'strike'))}
          title="Üstü çizili"
          disabled={readOnly || !ready}
          onClick={() => formatting.toggleStrike?.()}
        >
          <Strikethrough className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          className={ribbonIconBtn()}
          title="Biçimlendirmeyi temizle"
          disabled={readOnly || !ready}
          onClick={() => formatting.clearFormatting?.()}
        >
          <Eraser className="h-3.5 w-3.5" />
        </button>
      </RibbonGroup>

      <RibbonGroup label="Hizalama">
        {alignments.map(({ value, label, icon }) => (
          <button
            key={value}
            type="button"
            className={ribbonIconBtn(safeIsActive(tiptap, { textAlign: value }))}
            title={`${label} hizalama`}
            disabled={readOnly || !ready}
            onClick={() => formatting.setTextAlign(value)}
          >
            {icon}
          </button>
        ))}
      </RibbonGroup>

      <RibbonGroup label="Liste & Paragraf">
        <button
          type="button"
          className={ribbonIconBtn(safeIsActive(tiptap, 'bulletList'))}
          title="Madde işaretli liste"
          disabled={readOnly || !ready}
          onClick={() => formatting.toggleBulletList?.()}
        >
          <List className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          className={ribbonIconBtn(safeIsActive(tiptap, 'orderedList'))}
          title="Numaralı liste"
          disabled={readOnly || !ready}
          onClick={() => formatting.toggleOrderedList?.()}
        >
          <ListOrdered className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          className={ribbonIconBtn(safeIsActive(tiptap, 'blockquote'))}
          title="Alıntı bloğu"
          disabled={readOnly || !ready}
          onClick={() => formatting.toggleBlockquote?.()}
        >
          <Quote className="h-3.5 w-3.5" />
        </button>
      </RibbonGroup>
    </div>
  )
}

export function EditorRibbonPanels({
  activeTab,
  editor,
  readOnly,
  canSave,
  onTriggerSave,
  bridge
}: RibbonPanelProps): React.JSX.Element {
  if (activeTab === 'dosya') {
    return (
      <DosyaRibbonPanel
        readOnly={readOnly}
        canSave={canSave}
        onTriggerSave={onTriggerSave}
        bridge={bridge}
      />
    )
  }
  if (activeTab === 'ekle') {
    return <EkleRibbonPanel editor={editor} readOnly={readOnly} bridge={bridge} />
  }
  if (activeTab === 'sayfa-duzeni') {
    return <SayfaDuzeniRibbonPanel editor={editor} bridge={bridge} />
  }
  if (activeTab === 'gorunum') {
    return <GorunumRibbonPanel editor={editor} bridge={bridge} />
  }
  return <GirisRibbonPanel editor={editor} readOnly={readOnly} />
}
