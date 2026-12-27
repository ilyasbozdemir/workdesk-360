import React from 'react'
import { Building2, CheckCircle2, ChevronDown, ChevronUp, User, XCircle } from 'lucide-react'
import {
  sanitizeNumericInput,
  validateTckn,
  validateTaxNumber
} from '@temin360/direct-procurement-core'
import { Button } from '../../../components/ui/Button'
import { Input } from '../../../components/ui/Input'
import { Modal } from '../../../components/ui/Modal'
import { LogoUploadCard } from '../../kurum/components/LogolarTab'
import { FirmaInput } from '../index.hooks'
import { cn } from '../../../utils/cn'
import { parseCombinedContact } from '../utils/parseCombinedContact'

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

interface FirmaFormScreenProps {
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

export const FirmaFormScreen: React.FC<FirmaFormScreenProps> = ({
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
  const vknValid = vknStr.length > 0 && validateTaxNumber(vknStr)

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
      <form id="firma-form-screen" onSubmit={handleSubmit} className="space-y-5">
        {/* Gerçek / Tüzel Kişi Seçimi (Modern Sekmeli Kart) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-1.5 rounded-2xl bg-slate-100/90 dark:bg-slate-950 border border-slate-200/90 dark:border-slate-800">
          <button
            type="button"
            onClick={() => handleChange('firma_tipi', 'TUZEL')}
            className={cn(
              'flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl text-xs font-bold transition-all cursor-pointer border',
              !isGercek
                ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300 border-blue-200/90 dark:border-blue-800/70 shadow-sm ring-1 ring-blue-500/10'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-white/50 dark:hover:bg-slate-900/50'
            )}
          >
            <span
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-lg transition-colors',
                !isGercek
                  ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400'
                  : 'bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
              )}
            >
              <Building2 className="w-4 h-4" />
            </span>
            <span className="text-left">
              <span className="block leading-tight">Tüzel Kişi</span>
              <span className="block text-[10px] font-medium opacity-75">Şirket / Kurum</span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleChange('firma_tipi', 'GERCEK')}
            className={cn(
              'flex items-center justify-center gap-2.5 py-2.5 px-4 rounded-xl text-xs font-bold transition-all cursor-pointer border',
              isGercek
                ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-300 border-emerald-200/90 dark:border-emerald-800/70 shadow-sm ring-1 ring-emerald-500/10'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-white/50 dark:hover:bg-slate-900/50'
            )}
          >
            <span
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-lg transition-colors',
                isGercek
                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
                  : 'bg-slate-200/70 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
              )}
            >
              <User className="w-4 h-4" />
            </span>
            <span className="text-left">
              <span className="block leading-tight">Gerçek Kişi</span>
              <span className="block text-[10px] font-medium opacity-75">Şahıs İşletmesi</span>
            </span>
          </button>
        </div>

        {/* Temel Kimlik Bilgileri */}
        <div className="grid grid-cols-1 gap-4">
          <Field
            label={isGercek ? 'Ad Soyad / İşletme Unvanı' : 'Firma Ticari Unvanı'}
            field="unvan"
            form={form}
            handleChange={handleChange}
            required
            placeholder={isGercek ? 'Örn: Ahmet Yılmaz' : 'Örn: Örnek Tedarik Ltd. Şti.'}
          />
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
            {/[·|;]/.test(String(form.telefon ?? '')) && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200">
                <span>Telefon alanında birden fazla iletişim bilgisi (· / |) algılandı.</span>
                <button
                  type="button"
                  onClick={() => {
                    const parsed = parseCombinedContact(
                      String(form.telefon ?? ''),
                      String(form.faks ?? ''),
                      String(form.email ?? '')
                    )
                    if (parsed.telefon) handleChange('telefon', parsed.telefon)
                    if (parsed.faks) handleChange('faks', parsed.faks)
                    if (parsed.eposta) handleChange('email', parsed.eposta)
                  }}
                  className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100/70 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-300 cursor-pointer"
                >
                  Telefon / Faks / E-mail Ayır
                </button>
              </div>
            )}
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

        {!inline && (
          <div className="sticky bottom-0 z-10 -mx-4 sm:-mx-6 -mb-4 sm:-mb-6 mt-6 flex items-center justify-end gap-3 border-t border-slate-200/80 bg-white/95 px-4 sm:px-6 py-3.5 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95 rounded-b-2xl">
            <Button type="button" variant="outline" onClick={onClose}>
              İptal
            </Button>
            <Button type="submit" className="bg-blue-600 hover:bg-blue-700 shadow-md">
              {editingId ? 'Güncelle' : 'Firmayı Kaydet'}
            </Button>
          </div>
        )}
      </form>
  )

  if (inline) {
    if (!isOpen) return null
    return (
      <div className="flex h-full max-h-full w-full flex-col gap-4 overflow-y-auto p-4 sm:p-6 animate-in fade-in duration-200">
        <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/95 px-4 py-3 shadow-2xs backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95">
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              {titleText}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {descText}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Button type="button" variant="outline" onClick={onClose} className="h-8 text-xs">
              İptal
            </Button>
            <Button
              type="submit"
              form="firma-form-screen"
              className="h-8 bg-blue-600 text-xs hover:bg-blue-700 shadow-xs"
            >
              {editingId ? 'Güncelle' : 'Firmayı Kaydet'}
            </Button>
          </div>
        </div>
        <div className="w-full rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900 sm:p-6">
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
      className="max-w-6xl w-[95vw]"
    >
      {formContent}
    </Modal>
  )
}
