import React, { useCallback, useState } from 'react'
import { Building2, HelpCircle, Info, Loader2, Sparkles, Tag } from 'lucide-react'
import { YeniDosyaTabProps } from '../../../types'
import { TeminDosyasi } from '../../../dosyalar.hooks'
import { useWorkspaceStore } from '../../../../../store/workspaceStore'
import { useSettingsStore } from '../../../../../store/settingsStore'
import { useDosyalarHooks } from '../../../../dosyalar/dosyalar.hooks'
import { TagInput } from '../../../../../components/ui/TagInput'
import { ProjectInlineSection } from '../../../../../components/ui/ProjectInlineSection'
import { dialogs } from '../../../../../components/ui/alertDialogContext'
import { evaluateProcurementRule } from '@temin360/direct-procurement-core'
import { parseFormTags } from './utils/genelBilgilerUtils'
import { SonTeklifDateTimeField } from './components/SonTeklifDateTimeField'
import { YaklasikMaliyetCard } from './components/YaklasikMaliyetCard'
import { IhaleBayraklariPanel } from './components/IhaleBayraklariPanel'
import { ProcurementRuleMessages } from './components/ProcurementRuleMessages'

export function IhaleVeTeklifFinansalSection(props: YeniDosyaTabProps): React.JSX.Element {
  const { formData, setFormData, limitType, getIhaleSekliExplanation } = props

  const isAiConfigured = useSettingsStore((state) => state.isAiConfigured)
  const loadSettings = useSettingsStore((state) => state.loadSettings)
  const { activeDosyaId } = useWorkspaceStore()
  const { dosyalar } = useDosyalarHooks()
  const activeDosya = dosyalar.find((d) => d.id === activeDosyaId)
  const defaultEsas = activeDosya?.hesaplama_esasi || 'Ortalama fiyat esasına göre'

  const [isAiChecking, setIsAiChecking] = useState(false)

  const updateForm = useCallback(
    (patch: Partial<TeminDosyasi>) => {
      setFormData((prev) => ({ ...prev, ...patch }))
    },
    [setFormData]
  )

  const referenceDate =
    formData.dosya_acilis_tarihi || formData.son_teklif_verme_tarihi || undefined
  const hasContract = formData.teklif_sozlesme_turu !== 'Sözleşmesiz'
  const fiyatFarkiRule = evaluateProcurementRule({
    procurementType: 'DOGRUDAN_TEMIN',
    feature: 'FIYAT_FARKI',
    alimKonusu: formData.tur,
    hasContract,
    referenceDate
  })
  const ekFiyatFarkiRule = evaluateProcurementRule({
    procurementType: 'DOGRUDAN_TEMIN',
    feature: 'EK_FIYAT_FARKI',
    alimKonusu: formData.tur,
    referenceDate
  })

  React.useEffect(() => {
    loadSettings()
  }, [loadSettings])

  const handleAiCheckType = async () => {
    if (!formData.konu) {
      await dialogs.alert({
        title: 'Eksik Bilgi',
        message: "Lütfen önce Genel Bilgiler sekmesinden 'İşin Konusu / İhale Adı' alanını doldurun.",
        variant: 'warning'
      })
      return
    }

    setIsAiChecking(true)
    try {
      const prompt = `Kullanıcı "${formData.konu}" konusuyla bir Doğrudan Temin dosyası açmak istiyor. Sence bu alım türü hangisi olmalıdır? Seçenekler: "mal", "hizmet", "yapim_isi", "danismanlik". Lütfen sadece bu dört değerden birini döndür. Açıklama veya cümle yazma. C25 beton atımı, tamirat tadilat gibi işler "yapim_isi" olur.`

      const res = await (window as any).electron.ipcRenderer.invoke('ai:generate', {
        prompt,
        systemInstruction:
          "Sen kamu ihale mevzuatı uzmanısın. Kullanıcının iş tanımını analiz edip SADECE 'mal', 'hizmet', 'yapim_isi' veya 'danismanlik' kelimesini döndürmelisin."
      })

      if (res.success && res.data) {
        const suggestion = res.data.trim().toLowerCase()
        let matchedType = ''

        if (suggestion.includes('yapim') || suggestion.includes('yapım')) {
          matchedType = 'yapim_isi'
        } else if (suggestion.includes('hizmet')) matchedType = 'hizmet'
        else if (suggestion.includes('danis') || suggestion.includes('danış')) {
          matchedType = 'danismanlik'
        } else if (suggestion.includes('mal')) matchedType = 'mal'

        const typeNames: Record<string, string> = {
          mal: 'Mal Alımı',
          hizmet: 'Hizmet Alımı',
          yapim_isi: 'Yapım İşi',
          danismanlik: 'Danışmanlık Alımı'
        }

        if (matchedType && matchedType !== formData.tur) {
          const currentType = formData.tur || 'mal'
          if (matchedType !== 'mal') {
            await dialogs.alert({
              title: 'Yapay Zeka Değerlendirmesi',
              message: `Yapay Zeka bu işin "${typeNames[matchedType]}" niteliğinde olduğunu değerlendirdi.\n\nAncak şu anki sürümde şablon ve evrak süreçleri yalnızca "Mal Alımı" için tam olarak optimize edilmiştir. Hizmet ve Yapım işleri çok yakında aktif olacaktır.`,
              variant: 'info'
            })
          } else {
            const userConfirm = await dialogs.confirm({
              title: 'Tür Güncellemesi',
              message: `Yapay Zeka bu işin "${typeNames[matchedType]}" olması gerektiğini düşünüyor. Şu an "${typeNames[currentType]}" seçili.\n\nTürü "${typeNames[matchedType]}" olarak güncellemek ister misiniz?`,
              variant: 'default',
              confirmText: 'Evet, Güncelle'
            })
            if (userConfirm) {
              updateForm({ tur: matchedType })
            }
          }
        } else if (matchedType === formData.tur) {
          await dialogs.alert({
            title: 'Doğrulandı',
            message: `Yapay Zeka da sizinle aynı fikirde. Doğru tür seçilmiş: ${typeNames[matchedType]}`,
            variant: 'success'
          })
        } else {
          await dialogs.alert({
            title: 'Belirsiz Sonuç',
            message: `Yapay Zeka öneride bulunamadı veya anlaşılamayan bir sonuç döndü: ${res.data}`,
            variant: 'info'
          })
        }
      } else {
        await dialogs.alert({
          title: 'Yapay Zeka Hatası',
          message:
            'Yapay Zeka isteği başarısız oldu: ' +
            (res.error || 'Bilinmeyen hata (Ayarlardan API anahtarını kontrol edin)'),
          variant: 'warning'
        })
      }
    } catch (err: any) {
      await dialogs.alert({
        title: 'Hata',
        message: 'Hata oluştu: ' + err.message,
        variant: 'danger'
      })
    } finally {
      setIsAiChecking(false)
    }
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center gap-2">
        <Building2 className="text-indigo-500 w-5 h-5" />
        <h2 className="text-base font-bold text-slate-800 dark:text-white">
          İhale Koşulları, Teklif ve Finansal Detaylar
        </h2>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-450 mb-1.5">
            İhale Tipi
          </label>
          <input
            type="text"
            disabled
            value={formData.ihale_tipi || 'Doğrudan Temin'}
            className="w-full px-3.5 py-2.5 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs text-slate-500"
          />
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-450">
              Alım / İhale Türü
            </label>
            {isAiConfigured && (
              <button
                type="button"
                onClick={handleAiCheckType}
                disabled={isAiChecking}
                title="Yapay Zeka ile tür önerisi al"
                className="text-[10px] flex items-center gap-1 text-purple-600 hover:text-purple-700 bg-purple-50 hover:bg-purple-100 dark:bg-purple-900/30 dark:hover:bg-purple-900/50 dark:text-purple-400 px-2 py-0.5 rounded-md transition-colors font-medium border border-purple-200 dark:border-purple-800"
              >
                {isAiChecking ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Sparkles className="w-3 h-3" />
                )}
                {isAiChecking ? 'Kontrol ediliyor...' : 'AI Önerisi'}
              </button>
            )}
          </div>
          <select
            value={formData.tur || 'mal'}
            onChange={(e) => updateForm({ tur: e.target.value })}
            title="Alım / İhale Türü"
            className="w-full px-3.5 py-2.5 bg-slate-55 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800 dark:text-slate-200"
          >
            <option value="mal">Mal Alımı</option>
            <option value="hizmet" disabled className="text-slate-400 bg-slate-50 dark:bg-slate-900">
              Hizmet Alımı (Yakında)
            </option>
            <option
              value="yapim_isi"
              disabled
              className="text-slate-400 bg-slate-50 dark:bg-slate-900"
            >
              Yapım İşi (Yakında)
            </option>
            <option
              value="danismanlik"
              disabled
              className="text-slate-400 bg-slate-50 dark:bg-slate-900"
            >
              Danışmanlık Alımı (Yakında)
            </option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-455 mb-1.5 flex items-center gap-1">
            Doğrudan Temin Maddesi (İhale Şekli)
            <span title={getIhaleSekliExplanation?.(formData.ihale_sekli ?? undefined) || ''}>
              <HelpCircle size={13} className="text-slate-450 cursor-help" />
            </span>
          </label>
          <select
            title="Doğrudan Temin Maddesi Seçin"
            value={formData.ihale_sekli || (limitType === 'buyuksehir' ? '22/d*' : '22/d**')}
            onChange={(e) => updateForm({ ihale_sekli: e.target.value })}
            className="w-full px-3.5 py-2.5 bg-slate-55 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800 dark:text-slate-200"
          >
            <option value="22/d*">
              22/d* (Tek Yıldız - Büyükşehir Belediyesi Sınırları İçinde)
            </option>
            <option value="22/d**">
              22/d** (Çift Yıldız - Büyükşehir Dışındaki İdareler / İl ve İlçeler)
            </option>
            <option value="22/a">22/a (Tek Yetkili)</option>
            <option value="22/b">22/b (Özel Hak)</option>
            <option value="22/c">22/c (Uyum Alımı)</option>
          </select>
          {formData.ihale_sekli?.startsWith('22/d') ? (
            <p className="text-[10px] text-blue-600 dark:text-blue-400 mt-1 font-medium bg-blue-50 dark:bg-blue-900/20 p-1.5 rounded-lg border border-blue-100 dark:border-blue-800/50 leading-relaxed">
              <Info className="w-3 h-3 inline-block mr-1 mb-0.5" />
              EKAP Standardı: <strong>22/d* (Tek Yıldız)</strong> Büyükşehir belediyesi
              sınırlarındaki idarelerin limitini (1.021.827 TL),{' '}
              <strong>22/d** (Çift Yıldız)</strong> ise diğer il ve ilçe idarelerinin limitini
              (340.391 TL) ifade eder.
            </p>
          ) : (
            <p className="text-[10px] text-slate-500 dark:text-slate-450 mt-1 leading-normal">
              {getIhaleSekliExplanation?.(formData.ihale_sekli ?? undefined)}
            </p>
          )}
        </div>

        <YaklasikMaliyetCard
          formData={formData}
          defaultEsas={defaultEsas}
          onUpdate={updateForm}
        />

        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-450 mb-1.5">
            Teklif / Sözleşme Türü
          </label>
          <select
            value={formData.teklif_sozlesme_turu || 'Birim Fiyat'}
            onChange={(e) => {
              const nextTur = e.target.value
              updateForm({
                teklif_sozlesme_turu: nextTur,
                ...(nextTur === 'Sözleşmesiz'
                  ? { fiyat_farki_dayanagi: 'Fiyat Farkı Ödenmeyecek' }
                  : {})
              })
            }}
            className="w-full px-3.5 py-2.5 bg-slate-55 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800 dark:text-slate-200"
          >
            <option value="Birim Fiyat">Birim Fiyatlı Teklif</option>
            <option value="Götürü Bedel">Götürü Bedel Teklif</option>
            <option value="Sözleşmesiz">Sözleşme Yapılmayacak</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-455 mb-1.5">
            Fiyat Farkı Dayanağı
          </label>
          <select
            title="Fiyat Farkı Dayanağı"
            disabled={fiyatFarkiRule.disabled}
            value={
              fiyatFarkiRule.disabled
                ? 'Fiyat Farkı Ödenmeyecek'
                : formData.fiyat_farki_dayanagi || 'Fiyat Farkı Ödenmeyecek'
            }
            onChange={(e) => updateForm({ fiyat_farki_dayanagi: e.target.value })}
            className={`w-full px-3.5 py-2.5 border rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 ${
              fiyatFarkiRule.disabled
                ? 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400 cursor-not-allowed'
                : 'bg-slate-55 dark:bg-slate-955 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
            }`}
          >
            <option value="Fiyat Farkı Ödenmeyecek">Fiyat Farkı Ödenmeyecek</option>
            <option value="31.08.2013 Tarih ve 2013/5216 Sayılı Mal Alımı Bakanlar Kurulu Kararına Göre">
              31.08.2013 Tarih ve 2013/5216 Sayılı Mal Alımı Bakanlar Kurulu Kararına Göre
            </option>
            <option value="31.08.2013 Tarih ve 2013/5215 Sayılı Hizmet Alımı Bakanlar Kurulu Kararına Göre">
              31.08.2013 Tarih ve 2013/5215 Sayılı Hizmet Alımı Bakanlar Kurulu Kararına Göre
            </option>
          </select>
          {fiyatFarkiRule.disabled ? (
            <ProcurementRuleMessages messages={fiyatFarkiRule.messages} />
          ) : (
            <p className="mt-1 text-[10px] leading-snug text-slate-500 dark:text-slate-400">
              {fiyatFarkiRule.applicableBasisHint || 'İlgili BKK'} — Teklif aşamasından önce
              belirtilmeli ve sözleşmede açık hüküm bulunmalıdır.
            </p>
          )}
        </div>

        {ekFiyatFarkiRule.disabled && (
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-455 mb-1.5">
              Ek Fiyat Farkı
            </label>
            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
              <input type="checkbox" disabled checked={false} readOnly className="cursor-not-allowed" />
              <span className="text-xs text-slate-400 dark:text-slate-500">
                Doğrudan teminde uygulanamaz
              </span>
            </div>
            <ProcurementRuleMessages messages={ekFiyatFarkiRule.messages} />
          </div>
        )}

        <SonTeklifDateTimeField
          value={formData.son_teklif_verme_tarihi}
          onChange={(nextVal) => updateForm({ son_teklif_verme_tarihi: nextVal })}
        />

        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-455 mb-1.5">
            Tahmini Bitiş / Teslim Tarihi
          </label>
          <input
            type="date"
            value={formData.teslim_tarihi || ''}
            onChange={(e) => updateForm({ teslim_tarihi: e.target.value })}
            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800 dark:text-slate-200 font-semibold"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-455 mb-1.5">
            Teslim Süresi (Gün)
          </label>
          <input
            type="number"
            min="1"
            value={formData.teslim_gun ?? 7}
            onChange={(e) => updateForm({ teslim_gun: parseInt(e.target.value, 10) || 7 })}
            placeholder="7"
            className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800 dark:text-slate-200 font-semibold"
          />
        </div>

        <div className="col-span-full space-y-1.5">
          <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <Tag size={14} className="text-blue-500" />
            Dosya Etiketleri (Tags)
          </label>
          <TagInput
            autoSuggestText={(formData.konu || formData.isin_aciklamasi) ?? undefined}
            tags={parseFormTags(formData.tags)}
            onChange={(newTags) => updateForm({ tags: JSON.stringify(newTags) })}
          />
        </div>

        <div className="col-span-full">
          <ProjectInlineSection
            selectedProjectId={formData.project_id}
            onSelect={(proje) =>
              updateForm({
                project_id: proje?.id || null,
                proje_adi: proje?.proje_adi || null,
                proje_kodu: proje?.proje_kodu || null,
                proje_renk: proje?.renk || null
              })
            }
          />
        </div>
      </div>

      <IhaleBayraklariPanel formData={formData} onUpdate={updateForm} />
    </div>
  )
}
