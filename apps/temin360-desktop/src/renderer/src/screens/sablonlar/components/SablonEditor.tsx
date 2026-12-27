import React, { useEffect, useState } from 'react'

import Mustache from 'mustache'
import { SAYI_YAZI_MAP, sayiyiYaziyaCevir } from '../../../constants/sayiEslesmeleri'
import { ArrowLeft, Download, Eye, FileText, LayoutTemplate, Save, Sparkles } from 'lucide-react'
import { Button } from '../../../components/ui/Button'
import { Sablon, useSaveSablon } from '../index.hooks'
import { useSettingsStore } from '../../../store/settingsStore'
import { getInstitutionSuffixes } from '../../../utils/kurumHelper'
import { logActivity } from '../../../utils/logger'

import { AiTemplateGeneratorModal } from './AiTemplateGeneratorModal'
import { A4Editor } from '../../../components/editor/A4Editor'
import { PreviewTab } from './tabs/PreviewTab'
import { PdfTab } from './tabs/PdfTab'
import { dialogs } from '@renderer/components/ui/alertDialogContext'

export function SablonEditor({
  sablon,
  onBack
}: {
  sablon?: Sablon
  onBack: () => void
}): React.ReactElement {
  const {
    subInstitutionType,
    customSubInstitutionLabel,
    customSubInstitutionKurumumuz,
    customSubInstitutionKurumunuz,
    customSubInstitutionKurumu,
    customSubInstitutionKurumlari
  } = useSettingsStore()
  const [ad, setAd] = useState(sablon?.ad || '')
  const [dosyaAdi, setDosyaAdi] = useState(sablon?.dosya_adi || '')
  const [aciklama, setAciklama] = useState(sablon?.aciklama || '')
  const [htmlCode, setHtmlCode] = useState(sablon?.icerik || `<p>Merhaba, {{firma_adi}}!</p>`)
  const today = new Intl.DateTimeFormat('tr-TR', {
    timeZone: 'Europe/Istanbul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date())

  const defaultTestJson = `{
  "tarih": "${today}",
  "dosyaTarihi": "${today}",
  "firma_adi": "Test Firması A.Ş.",
  "kurumIci": true,
  "evrakSayisi": "12345",
  "sunulacakMakamAdi": "MAKAM ONAYINA",
  "dosyaKonusu": "KONUSU",
  "hazirlayanPersonelAdi": "Ahmet Yılmaz",
  "hazirlayanPersonelUnvan": "Satınalma Memuru",
  "onaylayanPersonelAdi": "Dr. Mehmet Demir",
  "onaylayanPersonelUnvan": "İl Sağlık Müdürü",
  "ilgiliPersonelAdi": "Ayşe Kaya",
  "ihtiyacKalemleri": [
    { "siraNo": 1, "kodu": "LAB-001", "malzemeAdi": "Eldiven", "ozelligi": "Nitril", "birimi": "Kutu", "kdvOrani": "%20", "miktar": 50 },
    { "siraNo": 2, "kodu": "LAB-002", "malzemeAdi": "Maske", "ozelligi": "N95", "birimi": "Adet", "kdvOrani": "%10", "miktar": 200 }
  ]
}
`
  const [testJson, setTestJson] = useState(defaultTestJson)
  const [activeTab, setActiveTab] = useState<'design' | 'preview' | 'pdf'>('design')
  const [pdfBase64, setPdfBase64] = useState<string>('')
  const [isPdfLoading, setIsPdfLoading] = useState(false)
  const [isAiModalOpen, setIsAiModalOpen] = useState(false)
  const [isSystemTemplate, setIsSystemTemplate] = useState(false)
  const [originalDosyaAdi, setOriginalDosyaAdi] = useState('')

  useEffect(() => {
    if (sablon?.dosya_adi && window.electron) {
      const dosya = sablon.dosya_adi
      const jsonFile = dosya.endsWith('.html') ? dosya + '.json' : dosya + '/index.html.json'

      window.electron.ipcRenderer
        .invoke('template:read-system', jsonFile)
        .then((res: any) => {
          if (res && res.success) {
            setTestJson(res.data)
            setIsSystemTemplate(true)
            setOriginalDosyaAdi(sablon.dosya_adi)
          } else if (sablon.test_verisi) {
            setTestJson(sablon.test_verisi)
          }
        })
        .catch(() => {
          if (sablon.test_verisi) setTestJson(sablon.test_verisi)
        })
    } else if (sablon?.test_verisi) {
      setTestJson(sablon.test_verisi)
    }
  }, [sablon])

  const saveSablon = useSaveSablon()

  const parsedData = React.useMemo(() => {
    const suffixes = getInstitutionSuffixes(subInstitutionType, {
      label: customSubInstitutionLabel,
      kurumumuz: customSubInstitutionKurumumuz,
      kurumunuz: customSubInstitutionKurumunuz,
      kurumu: customSubInstitutionKurumu,
      kurumlari: customSubInstitutionKurumlari
    })

    try {
      const parsed = JSON.parse(testJson)
      const kSayisi = parsed.kalemSayisi || parsed.ihtiyacKalemleri?.length || 0
      const kSayisiYazi = parsed.kalemSayisiYazi || sayiyiYaziyaCevir(kSayisi)
      return {
        sayiYazıyla: SAYI_YAZI_MAP,
        kurumumuz: suffixes.kurumumuz,
        kurumunuz: suffixes.kurumunuz,
        kurumu: suffixes.kurumu,
        kurumlari: suffixes.kurumlari,
        kalemSayisi: kSayisi,
        kalemSayisiYazi: kSayisiYazi,
        ...parsed
      }
    } catch {
      return {
        sayiYazıyla: SAYI_YAZI_MAP,
        kurumumuz: suffixes.kurumumuz,
        kurumunuz: suffixes.kurumunuz,
        kurumu: suffixes.kurumu,
        kurumlari: suffixes.kurumlari,
        kalemSayisi: 0,
        kalemSayisiYazi: 'sıfır'
      }
    }
  }, [
    testJson,
    subInstitutionType,
    customSubInstitutionLabel,
    customSubInstitutionKurumumuz,
    customSubInstitutionKurumunuz,
    customSubInstitutionKurumu,
    customSubInstitutionKurumlari
  ])

  // Calculate final HTML synchronously so iframe instantly updates via srcDoc
  const finalHtmlForPreview = (() => {
    try {
      const rawHtml = Mustache.render(htmlCode, parsedData)
      return rawHtml
    } catch (e) {
      return '<div style="color:red;padding:20px;">Şablon Hatası: ' + String(e) + '</div>'
    }
  })()

  const handleExportHtml = async () => {
    try {
      if (!window.electron) {
        await dialogs.alert({
          message: 'Bu özellik yalnızca masaüstü uygulamasında (Electron) çalışır.',
          variant: 'warning'
        })
        return
      }
      const rawHtml = Mustache.render(htmlCode, parsedData)
      const res = await window.electron.ipcRenderer.invoke(
        'export-html',
        rawHtml,
        { paperSize: 'A4' },
        ad || dosyaAdi
      )
      if (res.success) {
        await dialogs.alert({
          message: 'Şablon başarıyla HTML olarak dışa aktarıldı.',
          variant: 'success'
        })
      } else if (res.error !== 'İptal edildi') {
        await dialogs.alert({
          message: 'Dışa aktarma hatası: ' + res.error,
          variant: 'danger'
        })
      }
    } catch (err: any) {
      await dialogs.alert({
        message: 'Hata: ' + err.message,
        variant: 'danger'
      })
    }
  }

  const handleExportPdf = async () => {
    try {
      if (!window.electron) {
        await dialogs.alert({
          message: 'Bu özellik yalnızca masaüstü uygulamasında (Electron) çalışır.',
          variant: 'warning'
        })
        return
      }
      const rawHtml = Mustache.render(htmlCode, parsedData)
      const res = await window.electron.ipcRenderer.invoke(
        'export-pdf',
        rawHtml,
        null,
        ad || dosyaAdi
      )
      if (res.success) {
        await dialogs.alert({
          message: 'Şablon başarıyla PDF olarak dışa aktarıldı.',
          variant: 'success'
        })
      } else if (res.error !== 'İptal edildi') {
        await dialogs.alert({
          message: 'Dışa aktarma hatası: ' + res.error,
          variant: 'danger'
        })
      }
    } catch (err: any) {
      await dialogs.alert({
        message: 'Hata: ' + err.message,
        variant: 'danger'
      })
    }
  }

  const handleExportDocx = async () => {
    try {
      if (!window.electron) {
        await dialogs.alert({
          message: 'Bu özellik yalnızca masaüstü uygulamasında (Electron) çalışır.',
          variant: 'warning'
        })
        return
      }
      const rawHtml = Mustache.render(htmlCode, parsedData)
      const res = await window.electron.ipcRenderer.invoke('export-docx', rawHtml, ad || dosyaAdi)
      if (res.success) {
        await dialogs.alert({
          message: 'Şablon başarıyla Word (DOCX) olarak dışa aktarıldı.',
          variant: 'success'
        })
      } else if (res.error !== 'İptal edildi') {
        await dialogs.alert({
          message: 'Dışa aktarma hatası: ' + res.error,
          variant: 'danger'
        })
      }
    } catch (err: any) {
      await dialogs.alert({
        message: 'Hata: ' + err.message,
        variant: 'danger'
      })
    }
  }

  const handleUpdatePdfPreview = async () => {
    if (!window.electron) {
      await dialogs.alert({
        message:
          'PDF önizleme özelliği yalnızca masaüstü uygulamasında (Electron) çalışır. Tarayıcıda desteklenmemektedir.',
        variant: 'warning'
      })
      return
    }
    setIsPdfLoading(true)
    try {
      const rawHtml = Mustache.render(htmlCode, parsedData)
      const res = await window.electron.ipcRenderer.invoke('preview-pdf', rawHtml)
      if (res.success && res.data) {
        setPdfBase64(res.data)
      } else {
        await dialogs.alert({
          message: 'PDF oluşturulamadı: ' + res.error,
          variant: 'danger'
        })
      }
    } catch (err: any) {
      await dialogs.alert({
        message: 'Hata: ' + err.message,
        variant: 'danger'
      })
    } finally {
      setIsPdfLoading(false)
    }
  }

  useEffect(() => {
    if (activeTab === 'pdf' && !pdfBase64) {
      handleUpdatePdfPreview()
    }
  }, [activeTab, pdfBase64])

  const handleSave = async () => {
    if (!ad || !dosyaAdi) {
      await dialogs.alert({
        message: 'Lütfen şablon adı ve dosya adını girin.',
        variant: 'warning'
      })
      return
    }

    if (isSystemTemplate && dosyaAdi === originalDosyaAdi && !sablon) {
      await dialogs.alert({
        message:
          "Bu bir sistem şablonudur, değişikliklerinizi kaydetmek için lütfen dosya adını değiştirerek 'Farklı Kaydet' yapın (Örn: " +
          dosyaAdi +
          '_ozel).',
        variant: 'warning'
      })
      return
    }

    const message = 'Onaylıyor musunuz?'
    const isConfirmed = await dialogs.confirm({ message, variant: 'default' })
    if (!isConfirmed) return

    saveSablon.mutate(
      {
        ad,
        dosya_adi: dosyaAdi,
        dosya_turu: 'html',
        icerik: htmlCode,
        aciklama,
        test_verisi: testJson,
        oldSablon: sablon,
        extractedPlaceholders: []
      },
      {
        onSuccess: async () => {
          // Sistem şablonuysa dosyaya da kaydetmeye çalış
          if (isSystemTemplate && window.electron && dosyaAdi === originalDosyaAdi) {
            try {
              // html için
              await window.electron.ipcRenderer.invoke(
                'template:write-system',
                dosyaAdi + '.html',
                htmlCode
              )
              // json için
              await window.electron.ipcRenderer.invoke(
                'template:write-system',
                dosyaAdi + '.html.json',
                testJson
              )
            } catch (e) {
              console.error('Dosyaya yazma hatası:', e)
            }
          }
          await logActivity(
            'Şablon Kaydedildi',
            `"${ad}" isimli şablon başarıyla güncellendi.`,
            'success'
          )
          await dialogs.alert({
            message: 'Şablon başarıyla kaydedildi!',
            variant: 'success'
          })
          onBack()
        },
        onError: (err: any) => {
          void dialogs.alert({
            message: 'Kaydetme hatası: ' + err.message,
            variant: 'danger'
          })
        }
      }
    )
  }

  return (
    <div className="flex flex-col h-full space-y-4 animate-in fade-in slide-in-from-right-4 duration-300">
      <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-start gap-4">
          <Button
            variant="ghost"
            onClick={onBack}
            className="p-2 h-auto text-slate-500 hover:text-slate-800 dark:hover:text-white mt-1 shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
              {sablon ? sablon.ad + ' (v' + sablon.versiyon + ') Düzenle' : 'Yeni Şablon Oluştur'}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              HTML Şablonunuzu yazın, test verisi girin ve anlık önizleme alın. Yer tutucular için{' '}
              {'{{degisken}}'} kullanın.
              <br />
              <span className="inline-flex flex-wrap items-center gap-1 mt-1 text-xs bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 px-2 py-1 rounded-md border border-blue-100 dark:border-blue-800">
                💡 Geliştiriciler için web şablon test alanı:
                <a
                  href="https://doc-templater.ilyasbozdemir.dev/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold underline hover:text-blue-800 dark:hover:text-blue-300"
                >
                  doc-templater.ilyasbozdemir.dev
                </a>
                (Orada test edip kodunuzu buraya aktarabilirsiniz)
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 xl:justify-end shrink-0">
          <Button
            onClick={() => setIsAiModalOpen(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-xs font-semibold py-2 px-4 shadow-md flex items-center gap-2 text-white"
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI Sihirbazı
          </Button>

          <Button
            onClick={handleExportHtml}
            className="bg-blue-600 hover:bg-blue-700 text-xs font-semibold py-2 px-4 shadow-md flex items-center gap-2 text-white"
          >
            <Download className="w-3.5 h-3.5" />
            HTML İndir
          </Button>
          <Button
            onClick={handleExportPdf}
            className="bg-red-600 hover:bg-red-700 text-xs font-semibold py-2 px-4 shadow-md flex items-center gap-2 text-white"
          >
            <Download className="w-3.5 h-3.5" />
            PDF İndir
          </Button>
          <Button
            onClick={handleExportDocx}
            className="bg-sky-600 hover:bg-sky-700 text-xs font-semibold py-2 px-4 shadow-md flex items-center gap-2 text-white"
          >
            <Download className="w-3.5 h-3.5" />
            DOCX İndir
          </Button>
          <Button
            variant="outline"
            onClick={async () => {
              if (
                await dialogs.confirm({
                  message:
                    'Varsayılan şablona dönmek istediğinize emin misiniz? Yapılan tüm özelleştirmeler silinecektir.',
                  variant: 'warning'
                })
              ) {
                try {
                  if (!window.electron) {
                    await dialogs.alert({
          message: 'Bu özellik yalnızca masaüstü uygulamasında (Electron) çalışır.',
          variant: 'warning'
        })
                    return
                  }
                  const content = await window.electron.ipcRenderer.invoke(
                    'template:read-system',
                    dosyaAdi
                  )
                  const jsonContent = await window.electron.ipcRenderer.invoke(
                    'template:read-system',
                    dosyaAdi.endsWith('.html') ? dosyaAdi + '.json' : dosyaAdi + '/index.html.json'
                  )

                  if (content) {
                    setHtmlCode(content)
                    if (jsonContent) {
                      setTestJson(jsonContent)
                    }
                    setIsSystemTemplate(true)
                    setOriginalDosyaAdi(dosyaAdi)
                    await dialogs.alert({
                      message: 'Varsayılan şablon ve test verisi yüklendi.',
                      variant: 'success'
                    })
                  } else {
                    await dialogs.alert({
                      message: 'Varsayılan şablon dosyası bulunamadı.',
                      variant: 'warning'
                    })
                  }
                } catch (e: any) {
                  await dialogs.alert({
                    message: 'Hata: ' + e.message,
                    variant: 'danger'
                  })
                }
              }
            }}
            className="border-slate-200 hover:bg-slate-50 text-slate-600 dark:border-slate-700 dark:hover:bg-slate-800 text-xs font-semibold py-2 px-4 shadow-md flex items-center gap-2"
          >
            Varsayılana Dön
          </Button>
          <Button
            onClick={handleSave}
            disabled={saveSablon.isPending}
            className="bg-purple-600 hover:bg-purple-700 text-xs font-semibold py-2 px-4 shadow-md flex items-center gap-2 text-white"
          >
            <Save className="w-3.5 h-3.5" />
            {saveSablon.isPending ? 'Kaydediliyor...' : 'Kaydet'}
          </Button>
        </div>
      </div>

      <div className="flex gap-4">
        <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 shadow-sm flex items-center gap-3">
          <input
            value={ad}
            onChange={(e) => setAd(e.target.value)}
            placeholder="Şablon Adı (Örn: Komisyon Kararı)"
            className="flex-1 bg-transparent border-none outline-none text-sm font-semibold text-slate-800 dark:text-slate-200"
          />
          <div className="w-px h-6 bg-slate-200 dark:bg-slate-700"></div>
          <input
            value={dosyaAdi}
            onChange={(e) => setDosyaAdi(e.target.value)}
            placeholder="Dosya Adı (Örn: komisyon_karari)"
            className="flex-1 bg-transparent border-none outline-none text-sm text-slate-800 dark:text-slate-200"
          />
          <div className="w-px h-6 bg-slate-200 dark:bg-slate-700"></div>
          <input
            value={aciklama}
            onChange={(e) => setAciklama(e.target.value)}
            placeholder="Kısa Açıklama..."
            className="flex-1 bg-transparent border-none outline-none text-sm text-slate-800 dark:text-slate-200"
          />
        </div>
      </div>

      <div className="flex border-b border-slate-200 dark:border-slate-800 mb-2">
        <button
          onClick={() => setActiveTab('design')}
          className={`flex items-center gap-2 px-6 py-3 font-semibold text-sm border-b-2 transition-colors ${
            activeTab === 'design'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <LayoutTemplate className="w-4 h-4" />
          Word Görünümü (Tasarım)
        </button>
        <button
          onClick={() => setActiveTab('preview')}
          className={`flex items-center gap-2 px-6 py-3 font-semibold text-sm border-b-2 transition-colors ${
            activeTab === 'preview'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <Eye className="w-4 h-4" />
          Mustache.js Önizleme
        </button>
        <button
          onClick={() => setActiveTab('pdf')}
          className={`flex items-center gap-2 px-6 py-3 font-semibold text-sm border-b-2 transition-colors ${
            activeTab === 'pdf'
              ? 'border-blue-600 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
          }`}
        >
          <FileText className="w-4 h-4" />
          PDF Önizleme
        </button>
      </div>

      {activeTab === 'design' ? (
        <div className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <A4Editor content={htmlCode} onChange={setHtmlCode} />
        </div>
      ) : activeTab === 'preview' ? (
        <PreviewTab
          htmlCode={htmlCode}
          setHtmlCode={setHtmlCode}
          testJson={testJson}
          setTestJson={setTestJson}
          finalHtmlForPreview={finalHtmlForPreview}
        />
      ) : activeTab === 'pdf' ? (
        <PdfTab
          isPdfLoading={isPdfLoading}
          pdfBase64={pdfBase64}
          handleUpdatePdfPreview={handleUpdatePdfPreview}
        />
      ) : null}

      <AiTemplateGeneratorModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        currentHtml={htmlCode}
        onApply={(newHtml) => {
          setHtmlCode(newHtml)
        }}
      />
    </div>
  )
}
