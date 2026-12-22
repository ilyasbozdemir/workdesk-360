import React from 'react'
import { ArrowLeft, Building2, CheckCircle2, ChevronDown, ChevronUp, User, XCircle } from 'lucide-react'
import {
  sanitizeNumericInput,
  validateTckn,
  validateVergiNo
} from '@temin360/direct-procurement-core'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { LogoUploadCard } from '../../kurum/components/LogolarTab'
import { FirmaInput } from '../firmalar.hooks'
import { cn } from '../../../utils/cn'

const Field = ({
  label,
  field,
  form,
  handleChange,
  required,
  placeholder,
  readOnly,
  type = 'text',
  maxLength,
  numericOnly
}: {
  label: string
  field: keyof FirmaInput
  form: FirmaInput
  handleChange: (field: keyof FirmaInput, value: any) => void
  required?: boolean
  placeholder?: string
  readOnly?: boolean
  type?: string
  maxLength?: number
  numericOnly?: boolean
}) => (
  <div>
    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5 text-left">
      {label} {required && <span className="text-red-500">*</span>}
    </label>
    <Input
      type={type}
      inputMode={numericOnly ? 'numeric' : undefined}
      pattern={numericOnly ? '[0-9]*' : undefined}
      maxLength={maxLength}
      value={(form[field] ?? '') as string}
      onChange={(e) => {
        if (readOnly) return
        const nextVal = numericOnly
          ? sanitizeNumericInput(e.target.value, maxLength)
          : e.target.value
        handleChange(field, nextVal)
      }}
      placeholder={placeholder || label}
      required={required}
      disabled={readOnly}
      className={cn(
        'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-xs py-1.5 h-9',
        numericOnly && 'font-mono',
        readOnly && 'opacity-60 cursor-not-allowed bg-slate-100 dark:bg-slate-900'
      )}
    />
  </div>
)

interface FirmaModalProps {
  isOpen: boolean
  onClose: () => void
  editingId: number | null
  form: FirmaInput
  handleChange: (key: keyof FirmaInput, value: any) => void
  handleSubmit: (e: React.FormEvent) => Promise<void>
  showExtraFields: boolean
  setShowExtraFields: (val: boolean) => void
  inline?: boolean
}

export const FirmaModal: React.FC<FirmaModalProps> = ({
  isOpen,
  onClose,
  editingId,
  form,
  handleChange,
  handleSubmit,
  showExtraFields,
  setShowExtraFields,
  inline = false
}) => {
  const isGercek = form.firma_tipi === 'GERCEK'
  const tcknStr = (form.tc_kimlik_no || '').trim()
  const vknStr = (form.vergi_no || '').trim()
  const tcknValid = tcknStr.length > 0 && validateTckn(tcknStr)
  const vknValid = vknStr.length > 0 && validateVergiNo(vknStr)

  const [firmaLogo, setFirmaLogo] = React.useState<string | null>(null)
  const [logoStatus, setLogoStatus] = React.useState<{ type: 'success' | 'error'; msg: string } | null>(null)
  const logoSettingsKey = editingId ? `firma_logo_${editingId}` : null

  React.useEffect(() => {
    if (!isOpen || !logoSettingsKey || !window.electron?.ipcRenderer) {
      setFirmaLogo(null)
      setLogoStatus(null)
      return
    }
    let cancelled = false
    window.electron.ipcRenderer
      .invoke('db:get-settings')
      .then((res: { success?: boolean; data?: Record<string, string> }) => {
        if (cancelled || !res?.success || !res.data) return
        setFirmaLogo(res.data[logoSettingsKey] || null)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [isOpen, logoSettingsKey])

  const handleLogoChange = (val: string | null): void => {
    setFirmaLogo(val)
    if (!logoSettingsKey || !editingId || !window.electron?.ipcRenderer) return
    void window.electron.ipcRenderer
      .invoke('db:save-settings', { [logoSettingsKey]: val || '' })
      .then(() => {
        window.dispatchEvent(new CustomEvent('firma_logo_changed', { detail: { firmaId: editingId } }))
      })
      .catch(() => {
        setLogoStatus({ type: 'error', msg: 'Logo kaydedilemedi.' })
      })
  }

  const titleText = editingId ? 'Firma Bilgilerini Düzenle' : 'Yeni Tedarikçi Firma Ekle'
  const descText = editingId
    ? 'Firma bilgilerini güncelleyerek kaydedin.'
    : 'Tedarikçi firma bilgilerini sisteme kaydedin. Kişiler ve banka hesapları detay ekranından yönetilir.'

  const formContent = (
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Gerçek / Tüzel Kişi Seçimi */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => handleChange('firma_tipi', 'TUZEL')}
            className={cn(
              'flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer',
              !isGercek
                ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            )}
          >
            <Building2 className="w-4 h-4" />
            Tüzel Kişi (Şirket / Kurum)
          </button>
          <button
            type="button"
            onClick={() => handleChange('firma_tipi', 'GERCEK')}
            className={cn(
              'flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer',
              isGercek
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-2xs'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            )}
          >
            <User className="w-4 h-4" />
            Gerçek Kişi (Şahıs İşletmesi)
          </button>
        </div>

        {/* Temel Kimlik Bilgileri */}
        <div className="grid grid-cols-2 gap-4">
          <div className={editingId ? '' : 'col-span-2'}>
            <Field
              label={isGercek ? 'Ad Soyad / İşletme Unvanı' : 'Firma Ticari Unvanı'}
              field="unvan"
              form={form}
              handleChange={handleChange}
              required
              placeholder={isGercek ? 'Örn: Ahmet Yılmaz' : 'Örn: Örnek Tedarik Ltd. Şti.'}
            />
          </div>
          {editingId && (
            <Field
              label="Firma Kodu"
              field="firma_kodu"
              form={form}
              handleChange={handleChange}
              placeholder="Firma kodu"
            />
          )}
        </div>

        {/* Gerçek vs Tüzel Vergi / Kimlik Alanları */}
        {isGercek ? (
          <div className="space-y-3 p-3.5 rounded-xl bg-emerald-50/40 dark:bg-emerald-950/10 border border-emerald-200/60 dark:border-emerald-900/40">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Field
                  label="T.C. Kimlik No"
                  field="tc_kimlik_no"
                  form={form}
                  handleChange={handleChange}
                  required
                  numericOnly
                  maxLength={11}
                  placeholder="11 haneli TCKN"
                />
                {tcknStr.length > 0 && (
                  <div
                    className={cn(
                      'mt-1 text-[11px] flex items-center gap-1 font-medium',
                      tcknValid ? 'text-emerald-600' : 'text-rose-600'
                    )}
                  >
                    {tcknValid ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" /> Geçerli TCKN
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3 h-3" />{' '}
                        {tcknStr.length < 11
                          ? `${tcknStr.length}/11 hane`
                          : 'Geçersiz TCKN (algoritma hatası)'}
                      </>
                    )}
                  </div>
                )}
              </div>
              <Field
                label="Doğum Tarihi"
                field="dogum_tarihi"
                form={form}
                handleChange={handleChange}
                type="date"
              />
              <Field
                label="Vergi Dairesi"
                field="vergi_dairesi"
                form={form}
                handleChange={handleChange}
              />
            </div>
          </div>
        ) : (
          <div className="space-y-3 p-3.5 rounded-xl bg-blue-50/40 dark:bg-blue-950/10 border border-blue-200/60 dark:border-blue-900/40">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <Field
                  label="Vergi No (10 Hane)"
                  field="vergi_no"
                  form={form}
                  handleChange={handleChange}
                  required
                  numericOnly
                  maxLength={10}
                  placeholder="10 haneli VKN"
                />
                {vknStr.length > 0 && (
                  <div
                    className={cn(
                      'mt-1 text-[11px] flex items-center gap-1 font-medium',
                      vknValid ? 'text-emerald-600' : 'text-rose-600'
                    )}
                  >
                    {vknValid ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" /> 10 Hane Geçerli
                      </>
                    ) : (
                      <>
                        <XCircle className="w-3 h-3" /> 10 hane sayısal olmalı
                      </>
                    )}
                  </div>
                )}
              </div>
              <Field
                label="Vergi Dairesi"
                field="vergi_dairesi"
                form={form}
                handleChange={handleChange}
              />
              <Field
                label="Şirket Türü"
                field="sirket_turu"
                form={form}
                handleChange={handleChange}
                placeholder="Ltd. Şti., A.Ş. vb."
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <Field
                label="MERSİS No"
                field="mersis_no"
                form={form}
                handleChange={handleChange}
                numericOnly
                maxLength={16}
              />
              <Field
                label="Ticaret Sicil No"
                field="ticaret_sicil_no"
                form={form}
                handleChange={handleChange}
              />
              <Field
                label="Oda Sicil No"
                field="oda_sicil_no"
                form={form}
                handleChange={handleChange}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Field
                label="İmza Yetkilisi"
                field="imza_yetkilisi"
                form={form}
                handleChange={handleChange}
              />
              <Field
                label="İmza Sirküleri Bitiş Tarihi"
                field="imza_sirkuleri_bitis_tarihi"
                form={form}
                handleChange={handleChange}
                type="date"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-4">
          <Field
            label="İştigal Konusu"
            field="istigal_konusu"
            form={form}
            handleChange={handleChange}
            placeholder="Yapı malzemesi, kırtasiye vb."
          />
          <Field
            label="KEP Adresi"
            field="kep_adresi"
            form={form}
            handleChange={handleChange}
            placeholder="firma@hs01.kep.tr"
          />
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(form.e_fatura_mukellefi_mi)}
            onChange={(e) => handleChange('e_fatura_mukellefi_mi', e.target.checked ? 1 : 0)}
          />
          E-Fatura Mükellefi
        </label>

        <button
          type="button"
          onClick={() => setShowExtraFields(!showExtraFields)}
          className="flex items-center gap-1.5 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 font-semibold mt-2 cursor-pointer w-full justify-center bg-blue-50 dark:bg-blue-900/20 py-2.5 rounded-xl transition-colors"
        >
          {showExtraFields ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
          {showExtraFields
            ? 'Adres, İletişim & CRM Bilgilerini Gizle'
            : 'Adres, İletişim & CRM Bilgilerini Göster'}
        </button>

        {showExtraFields && (
          <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800 animate-in fade-in slide-in-from-top-2 duration-300">
            <Field label="Adres" field="adres" form={form} handleChange={handleChange} />
            <div className="grid grid-cols-3 gap-4">
              <Field label="İlçe" field="ilce" form={form} handleChange={handleChange} />
              <Field
                label="Posta Kodu"
                field="posta_kodu"
                form={form}
                handleChange={handleChange}
                numericOnly
                maxLength={5}
              />
              <Field label="İl" field="il" form={form} handleChange={handleChange} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Telefon" field="telefon" form={form} handleChange={handleChange} />
              <Field label="Faks" field="faks" form={form} handleChange={handleChange} />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <Field label="E-mail" field="email" form={form} handleChange={handleChange} type="email" />
              <Field label="Web Adresi" field="web_adresi" form={form} handleChange={handleChange} />
              <Field label="Uyruğu" field="uyrugu" form={form} handleChange={handleChange} />
            </div>

            {/* CRM Alanları */}
            <div className="space-y-4 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                CRM & Performans Değerlendirmesi
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                    Deneyim Skoru (0-5)
                  </label>
                  <select
                    value={form.deneyim_skoru || 0}
                    onChange={(e) => handleChange('deneyim_skoru', Number(e.target.value))}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs py-1.5 h-9 rounded-xl px-2 outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value={0}>Seçilmedi (0)</option>
                    <option value={1}>1 - Çok Zayıf</option>
                    <option value={2}>2 - Zayıf</option>
                    <option value={3}>3 - Orta</option>
                    <option value={4}>4 - İyi</option>
                    <option value={5}>5 - Mükemmel</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                    Kalite Skoru (0-5)
                  </label>
                  <select
                    value={form.kalite_skoru || 0}
                    onChange={(e) => handleChange('kalite_skoru', Number(e.target.value))}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs py-1.5 h-9 rounded-xl px-2 outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value={0}>Seçilmedi (0)</option>
                    <option value={1}>1 - Kalitesiz</option>
                    <option value={2}>2 - Düşük Kalite</option>
                    <option value={3}>3 - Standart</option>
                    <option value={4}>4 - Yüksek Kalite</option>
                    <option value={5}>5 - Üst Düzey</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                    Ödeme Disiplini
                  </label>
                  <select
                    value={form.odeme_disiplini ?? 1}
                    onChange={(e) => handleChange('odeme_disiplini', Number(e.target.value))}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs py-1.5 h-9 rounded-xl px-2 outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value={1}>Zamanında / Düzenli</option>
                    <option value={0}>Aksatıyor / Sorunlu</option>
                  </select>
                </div>
              </div>

              {/* Kara Liste Toggle */}
              <div className="bg-red-50/50 dark:bg-red-950/20 border border-red-200/60 dark:border-red-900/40 p-3.5 rounded-2xl space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-red-700 dark:text-red-400">
                    Kara Liste (Güvenilmez Firma Durumu)
                  </span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(form.kara_liste)}
                      onChange={(e) => handleChange('kara_liste', e.target.checked ? 1 : 0)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-300 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:after:border-slate-600 peer-checked:bg-red-600"></div>
                  </label>
                </div>

                {Boolean(form.kara_liste) && (
                  <div>
                    <label className="block text-[11px] font-semibold text-red-600 dark:text-red-300 mb-1">
                      Kara Liste Nedeni / Açıklaması
                    </label>
                    <textarea
                      value={form.kara_liste_neden || ''}
                      onChange={(e) => handleChange('kara_liste_neden', e.target.value)}
                      placeholder="Örn: Taahhüt edilen teslimatı geciktirdi veya eksik teslim etti."
                      rows={2}
                      className="w-full bg-white dark:bg-slate-900 border border-red-300 dark:border-red-800 rounded-xl p-2.5 text-xs text-slate-800 dark:text-slate-100 outline-none focus:ring-2 focus:ring-red-500"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Kurumsal Firma Logosu (düzenleme modunda) */}
        {editingId && (
          <div className="space-y-2">
            <LogoUploadCard
              title="Kurumsal Firma Logosu"
              description="Firma kartında ve iletişim çıktılarında gösterilir. Şeffaf PNG veya SVG önerilir (Kare 1:1 → 512×512 px, Yatay 2:1 → 300×150 px)."
              value={firmaLogo}
              onChange={handleLogoChange}
              recommendedSize="512×512 px (1:1) · Yatay: 300×150 px"
              maxDimension={512}
              onError={(msg) => setLogoStatus({ type: 'error', msg })}
              onSuccess={(msg) => setLogoStatus({ type: 'success', msg })}
            />
            {logoStatus && (
              <p
                className={cn(
                  'text-[11px] font-medium px-1',
                  logoStatus.type === 'success'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                )}
              >
                {logoStatus.msg}
              </p>
            )}
          </div>
        )}

        <div className="flex justify-end gap-3 pt-4 border-t border-slate-100 dark:border-slate-800 mt-6">
          <Button type="button" variant="outline" onClick={onClose}>
            İptal
          </Button>
          <Button type="submit" className="bg-blue-600 hover:bg-blue-700 shadow-md">
            {editingId ? 'Güncelle' : 'Firmayı Kaydet'}
          </Button>
        </div>
      </form>
  )

  if (inline) {
    if (!isOpen) return null
    return (
      <div className="p-4 sm:p-6 flex flex-col gap-4 w-full h-full overflow-y-auto max-h-full animate-in fade-in duration-200">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl px-4 py-3 shadow-2xs">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-8 px-2.5 text-xs font-semibold rounded-xl gap-1.5 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Geri
            </Button>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                {titleText}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {descText}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 rounded-2xl p-4 sm:p-6 shadow-2xs max-w-4xl w-full">
          {formContent}
        </div>
      </div>
    )
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={titleText}
      description={descText}
      className="max-w-2xl"
    >
      {formContent}
    </Modal>
  )
}
