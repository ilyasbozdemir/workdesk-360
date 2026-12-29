import React, { useState } from 'react'
import { Check, Save } from 'lucide-react'
import {
  outputProfileService,
  type CorporateOutputProfile,
  type OutputProfileConfigState
} from '../../../services/print/OutputProfileService'

interface CiktiProfilleriTabProps {
  outputConfig: OutputProfileConfigState
  sablons: any[]
  onSaveConfig: (next: OutputProfileConfigState) => Promise<void>
}

export const CiktiProfilleriTab: React.FC<CiktiProfilleriTabProps> = ({
  outputConfig,
  sablons,
  onSaveConfig
}) => {
  const [selectedProfileId, setSelectedProfileId] = useState(
    outputConfig.profiles[0]?.id || 'kurum-ici'
  )
  const [savedNote, setSavedNote] = useState(false)

  const currentProfile =
    outputConfig.profiles.find((p) => p.id === selectedProfileId) || outputConfig.profiles[0]

  const updateProfileField = <K extends keyof CorporateOutputProfile>(
    key: K,
    val: CorporateOutputProfile[K]
  ) => {
    const nextProfiles = outputConfig.profiles.map((p) =>
      p.id === currentProfile.id ? { ...p, [key]: val } : p
    )
    void onSaveConfig({ ...outputConfig, profiles: nextProfiles })
    setSavedNote(true)
    setTimeout(() => setSavedNote(false), 1800)
  }

  const updateTemplateDefault = (templateCode: string, profileId: string) => {
    void onSaveConfig({
      ...outputConfig,
      templateDefaults: {
        ...outputConfig.templateDefaults,
        [templateCode]: profileId
      }
    })
    setSavedNote(true)
    setTimeout(() => setSavedNote(false), 1800)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-600 dark:text-slate-300">
          Kurumsal çıktı profilleri yerel yazıcı ayarlarından bağımsızdır; kurum içi belgelerde
          gereksiz dış iletişim alt bilgisi (footer) basılmaz.
        </p>
        {savedNote && (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600">
            <Check className="w-3.5 h-3.5" />
            Kaydedildi
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="space-y-2">
          {outputConfig.profiles.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedProfileId(p.id)}
              className={`w-full text-left p-3 rounded-xl border cursor-pointer transition-all ${
                p.id === currentProfile?.id
                  ? 'bg-blue-50/70 dark:bg-blue-950/30 border-blue-400 text-blue-900 dark:text-blue-200'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="text-xs font-extrabold">{p.name}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">{p.description}</div>
            </button>
          ))}
        </div>

        {currentProfile && (
          <div className="lg:col-span-2 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="text-sm font-extrabold">{currentProfile.name}</div>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                {currentProfile.kurumIci ? 'Kurum İçi' : 'Kurum Dışı'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              {(
                [
                  ['kurumIci', 'Kurum İçi Belge (Dış Footer Gizle)'],
                  ['showLogos', 'Kurum Logosu Göster'],
                  ['antetBirimGosterilsin', 'Birim Anteti Göster'],
                  ['showKurumInfo', 'Üst Antet / Kurum Bilgisi'],
                  ['showContactInfo', 'Adres, Telefon & E-posta'],
                  ['showFooter', 'Resmî Alt Bilgi (Footer)'],
                  ['showSignatures', 'İmza Alanları'],
                  ['showPageNumbers', 'Sayfa Numarası']
                ] as const
              ).map(([field, label]) => (
                <label
                  key={field}
                  className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(currentProfile[field])}
                    onChange={(e) => updateProfileField(field, e.target.checked)}
                    className="rounded text-blue-600"
                  />
                  <span className="font-semibold">{label}</span>
                </label>
              ))}
            </div>

            <div className="pt-2">
              <label className="block text-xs font-bold text-slate-600 mb-1">
                Belge Başlık Düzeni
              </label>
              <select
                value={currentProfile.headerLayout}
                onChange={(e) =>
                  updateProfileField(
                    'headerLayout',
                    e.target.value as CorporateOutputProfile['headerLayout']
                  )
                }
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              >
                <option value="standart">Standart Resmî Yazı</option>
                <option value="kompakt">Kompakt İç Form</option>
                <option value="resmi_dis">Resmî Dış Yazışma</option>
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Şablon Varsayılan Çıktı Profilleri */}
      <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
        <div className="text-xs font-extrabold flex items-center gap-1.5">
          <Save className="w-3.5 h-3.5 text-blue-500" />
          <span>Belge Şablonu Varsayılan Çıktı Profilleri</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-64 overflow-y-auto">
          {sablons.map((s) => {
            const code = String(s.dosya_adi || '').replace(/\.html$/, '')
            const activePid = outputProfileService.resolveProfileForTemplate(
              code,
              null,
              outputConfig
            ).id
            return (
              <div
                key={s.id}
                className="flex items-center justify-between gap-2 p-2 rounded-lg border border-slate-100 dark:border-slate-800 text-xs"
              >
                <span className="truncate font-medium">{s.ad}</span>
                <select
                  value={activePid}
                  onChange={(e) => updateTemplateDefault(code, e.target.value)}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px] shrink-0"
                >
                  {outputConfig.profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
