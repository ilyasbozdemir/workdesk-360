import React from 'react'
import {
  ArrowRight,
  Calculator,
  Coins,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Plus,
  Printer,
  Trophy,
  Users
} from 'lucide-react'
import { Modal } from '../ui/Modal'
import { type Doc, fmt } from '../../screens/dosya/dosyaDetay/merkez/types'
import type { DosyaDetayV2Firma } from '../../screens/dosya/dosyaDetay/v2/index.types'

export interface IstekliFirmalarModalProps {
  isOpen: boolean
  onClose: () => void
  firmalar: DosyaDetayV2Firma[]
  docs?: Doc[]
  onOpenDoc: (doc: Doc) => void
  onOpenStage: (stageNo: number) => void
  onOpenCiktiMerkezi: () => void
}

function getInitials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (words.length === 0) return 'FM'
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase()
  return (words[0][0] + (words[1][0] || '') + (words[2]?.[0] || '')).toUpperCase()
}

const ARASTIRMA_BELGELERI = [
  {
    label: 'Fiyat Araştırma Mektubu',
    sub: 'Firmalara gönderilecek mektup',
    docName: 'Araştırma Mektubu',
    icon: FileText
  },
  {
    label: 'Yaklaşık Maliyet Araştırma Mektubu',
    sub: 'Maliyet araştırması formu',
    docName: 'Yaklaşık Maliyet Araştırma Mektubu',
    icon: Calculator
  },
  {
    label: 'Birim Fiyat Teklif Cetveli',
    sub: 'Teklif toplama cetveli',
    docName: 'Birim Fiyat Teklif Cetveli',
    icon: FileSpreadsheet
  },
  {
    label: 'Piyasa Fiyat Araştırma Tutanağı',
    sub: 'Karşılaştırma ve karar tutanağı',
    docName: 'Piyasa Fiyat Tutanağı',
    icon: FileCheck2
  }
] as const

export function IstekliFirmalarModal({
  isOpen,
  onClose,
  firmalar,
  docs = [],
  onOpenDoc,
  onOpenStage,
  onOpenCiktiMerkezi
}: IstekliFirmalarModalProps): React.JSX.Element {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      className="max-w-3xl w-full"
      title="İstekli Firmalar ve Araştırma İşlemleri"
      description="Araştırma mektubu ve teklif cetveli belgelerini yazdırın, ardından teklif fiyatlarını girmek için piyasa araştırmasına geçin."
    >
      <div className="flex flex-col gap-5">
        {/* 1. İstekli Firmalar Listesi */}
        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <Users className="h-3.5 w-3.5" />
              Dosyadaki İstekli Firmalar ({firmalar.length})
            </h3>
            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenStage(2)
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 dark:border-blue-800/70 dark:bg-blue-950/50 dark:text-blue-300 cursor-pointer"
            >
              <Plus className="h-3 w-3" />
              Firma Ekle / Düzenle
            </button>
          </div>

          {firmalar.length > 0 ? (
            <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {firmalar.map((f, idx) => (
                <div
                  key={`${f.id ?? 'f'}-${idx}`}
                  className="flex items-center justify-between gap-3 px-3 py-2.5 bg-white dark:bg-slate-900"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[11px] font-black text-blue-700 border border-slate-200 dark:bg-slate-800 dark:text-blue-300 dark:border-slate-700">
                      {getInitials(f.unvan)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="truncate text-xs font-bold text-slate-900 dark:text-white">
                          {f.unvan}
                        </span>
                        {f.isWinner && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60">
                            <Trophy className="h-2.5 w-2.5" />
                            Kazanan
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[10.5px] text-slate-500 dark:text-slate-400">
                        {[
                          f.vergiNo ? `VKN: ${f.vergiNo}` : null,
                          f.telefon || null,
                          f.eposta || null
                        ]
                          .filter(Boolean)
                          .join(' • ') || 'İletişim bilgisi yok'}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    {f.teklifToplami > 0 ? (
                      <span className="text-xs font-extrabold text-slate-900 dark:text-white whitespace-nowrap">
                        {fmt(f.teklifToplami)}
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60 whitespace-nowrap">
                        Fiyat girilmedi
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-850/50 dark:text-slate-400">
              Bu dosyaya henüz istekli firma eklenmemiş. 2. adımdan firma ekleyip araştırma
              formlarını oluşturabilirsiniz.
            </div>
          )}
        </div>

        {/* 2. Araştırma Belgelerini Yazdır */}
        <div>
          <h3 className="mb-2 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400">
            <Printer className="h-3.5 w-3.5" />
            Araştırma Formları ve Belgeler
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {ARASTIRMA_BELGELERI.map((item) => {
              const ItemIcon = item.icon
              return (
                <button
                  key={item.docName}
                  type="button"
                  onClick={() => {
                    onClose()
                    const matched = docs.find((d) => d.n === item.docName)
                    onOpenDoc(matched ?? { id: 0, n: item.docName, s: 2, st: 0 })
                  }}
                  className="group flex items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left hover:border-blue-300 hover:bg-blue-50/50 dark:border-slate-800 dark:bg-slate-850/60 dark:hover:border-blue-700 cursor-pointer transition-all"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-blue-600 border border-slate-200 dark:bg-slate-800 dark:text-blue-400 dark:border-slate-700">
                      <ItemIcon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <span className="block truncate text-xs font-bold text-slate-900 dark:text-white">
                        {item.label}
                      </span>
                      <span className="block truncate text-[10.5px] text-slate-500 dark:text-slate-400">
                        {item.sub}
                      </span>
                    </div>
                  </div>
                  <Printer className="h-3.5 w-3.5 shrink-0 text-slate-400 group-hover:text-blue-600" />
                </button>
              )
            })}
          </div>
        </div>

        {/* 3. Alt Aksiyon Çubuğu */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              onClose()
              onOpenCiktiMerkezi()
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" />
            Toplu Çıktı Merkezi
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              Kapat
            </button>
            <button
              type="button"
              onClick={() => {
                onClose()
                onOpenStage(2)
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-blue-700 cursor-pointer"
            >
              <Coins className="h-3.5 w-3.5" />
              <span>Fiyatları Gir &amp; Piyasa Araştırmasını Aç</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
