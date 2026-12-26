import React, { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Code2,
  Eye,
  Mail,
  Printer,
  RotateCcw,
  Save,
  Send,
  X
} from 'lucide-react'
import {
  distributionService,
  type DistributionChannel,
  type DistributionRecord,
  type RecipientType
} from '../../../services/print/DistributionService'
import {
  DEFAULT_FIRM_EMAIL_HBS,
  loadFirmEmailHbsTemplate,
  renderHbsEmailTemplate,
  saveFirmEmailHbsTemplate
} from '../../../services/print/FirmEmailTemplateService'
import { sanitizeHtml } from '../../../utils/sanitize'
import { useSettingsStore } from '../../../store/settingsStore'
import { dialogs } from '../../../components/ui/alertDialogContext'

interface DagitmaMerkeziTabProps {
  activeDosyaId: number | null
  activeDosya?: any | null
  sablons: any[]
  invitedFirms: any[]
  distributions: DistributionRecord[]
  onDistributionsChange: (next: DistributionRecord[]) => void
}

export const DagitmaMerkeziTab: React.FC<DagitmaMerkeziTabProps> = ({
  activeDosyaId,
  activeDosya = null,
  sablons,
  invitedFirms,
  distributions,
  onDistributionsChange
}) => {
  const institutionName = useSettingsStore((s) => s.institutionName)
  const [selectedSablonCode, setSelectedSablonCode] = useState('fiyat-arastirma-mektubu')
  const [aliciTipi, setAliciTipi] = useState<RecipientType>('firma')
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([])
  const [customRecipient, setCustomRecipient] = useState('')
  const [customEmail, setCustomEmail] = useState('')
  const [kanal, setKanal] = useState<DistributionChannel>('her_ikisi')
  const [belgeAdedi, setBelgeAdedi] = useState(1)

  const [hbsTemplate, setHbsTemplate] = useState(DEFAULT_FIRM_EMAIL_HBS)
  const [showHbsPanel, setShowHbsPanel] = useState(false)
  const [ozelNot, setOzelNot] = useState('')
  const [attachPdf, setAttachPdf] = useState(true)
  const [sendingMail, setSendingMail] = useState(false)
  const [confirmModalOpen, setConfirmModalOpen] = useState(false)
  const [confirmRows, setConfirmRows] = useState<
    Array<{ key: string; name: string; aliciAdi: string; email: string; included: boolean }>
  >([])
  const [testEmail, setTestEmail] = useState('')
  const [sendingTest, setSendingTest] = useState(false)

  useEffect(() => {
    void loadFirmEmailHbsTemplate().then((tpl) => setHbsTemplate(tpl))
  }, [])

  const selectedSablon = useMemo(
    () =>
      sablons.find(
        (s) => String(s.dosya_adi || '').replace(/\.html$/, '') === selectedSablonCode
      ),
    [sablons, selectedSablonCode]
  )

  const previewFirmaName =
    selectedRecipients[0] || customRecipient.trim() || 'Örnek İstekli Firma Ltd. Şti.'

  const renderedEmailPreview = useMemo(
    () =>
      renderHbsEmailTemplate(hbsTemplate, {
        kurumAdi: institutionName || 'Kurumumuz',
        dosyaNo: activeDosya?.temin_no || (activeDosyaId ? `DT-${activeDosyaId}` : '-'),
        dosyaKonusu: activeDosya?.konu || 'Doğrudan Temin Alımı',
        belgeAdi: selectedSablon?.ad || selectedSablonCode,
        firmaAdi: previewFirmaName,
        sonTeklifTarihi: activeDosya?.son_teklif_tarihi || '',
        ozelNot,
        tarih: new Date().toLocaleDateString('tr-TR')
      }),
    [
      hbsTemplate,
      institutionName,
      activeDosya,
      activeDosyaId,
      selectedSablon,
      selectedSablonCode,
      previewFirmaName,
      ozelNot
    ]
  )

  const toggleRecipient = (name: string) => {
    setSelectedRecipients((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]
    )
  }

  const handleCreateDistribution = () => {
    if (!activeDosyaId) return
    const sablon = sablons.find(
      (s) => String(s.dosya_adi || '').replace(/\.html$/, '') === selectedSablonCode
    )
    const belgeAdi = sablon?.ad || selectedSablonCode
    const targets = [
      ...selectedRecipients,
      ...(customRecipient.trim() ? [customRecipient.trim()] : [])
    ]
    if (targets.length === 0) return

    const next = distributionService.createBatch(
      targets.map((aliciAdi) => ({
        dosyaId: activeDosyaId,
        templateCode: selectedSablonCode,
        belgeAdi,
        aliciTipi,
        aliciAdi,
        belgeAdedi: Math.max(1, belgeAdedi),
        kanal,
        durum: kanal === 'elektronik' ? 'gonderildi' : 'hazirlandi'
      }))
    )
    onDistributionsChange(next.filter((r) => r.dosyaId === activeDosyaId))
    setSelectedRecipients([])
    setCustomRecipient('')
  }

  const handleOpenSendConfirm = () => {
    if (!activeDosyaId) return
    const rows: Array<{
      key: string
      name: string
      aliciAdi: string
      email: string
      included: boolean
    }> = []

    selectedRecipients.forEach((name) => {
      const matched = invitedFirms.find(
        (f: any) => (f.unvan || f.firma_adi || `Firma #${f.id}`) === name
      )
      rows.push({
        key: `firm_${matched?.id || name}`,
        name,
        aliciAdi: matched?.ilgili_kisi ? String(matched.ilgili_kisi).trim() : name,
        email: matched?.email ? String(matched.email).trim() : '',
        included: true
      })
    })
    if (customRecipient.trim() || customEmail.trim()) {
      rows.push({
        key: 'custom_recipient',
        name: customRecipient.trim() || customEmail.trim(),
        aliciAdi: customRecipient.trim() || customEmail.trim(),
        email: customEmail.trim(),
        included: true
      })
    }

    if (rows.length === 0) {
      void dialogs.alert({
        title: 'Alıcı Seçilmedi',
        message: 'Önce en az bir istekli firma seçin veya ek alıcı bilgisi girin.',
        variant: 'warning'
      })
      return
    }

    setConfirmRows(rows)
    setConfirmModalOpen(true)
  }

  const handleSendTestEmail = async () => {
    if (!activeDosyaId) return
    const targetEmail = testEmail.trim()
    if (!targetEmail || !targetEmail.includes('@')) {
      await dialogs.alert({
        title: 'Geçersiz Test Adresi',
        message: 'Lütfen geçerli bir kontrol/test e-posta adresi girin.',
        variant: 'warning'
      })
      return
    }
    const ipc = (window as any).electron?.ipcRenderer
    if (!ipc) return

    const belgeAdi = selectedSablon?.ad || selectedSablonCode
    setSendingTest(true)
    try {
      const htmlBody = renderHbsEmailTemplate(hbsTemplate, {
        kurumAdi: institutionName || 'Kurumumuz',
        dosyaNo: activeDosya?.temin_no || `DT-${activeDosyaId}`,
        dosyaKonusu: activeDosya?.konu || 'Doğrudan Temin Alımı',
        belgeAdi,
        firmaAdi: confirmRows[0]?.aliciAdi || previewFirmaName,
        sonTeklifTarihi: activeDosya?.son_teklif_tarihi || '',
        ozelNot,
        tarih: new Date().toLocaleDateString('tr-TR')
      })
      const pdfHtml = attachPdf ? String(selectedSablon?.icerik || htmlBody) : undefined
      const res = await ipc.invoke('email:send-firm-distribution', {
        to: targetEmail,
        subject: `[TEST] ${activeDosya?.temin_no || `DT-${activeDosyaId}`} — ${belgeAdi}`,
        html: htmlBody,
        pdfHtml,
        pdfFileName: `${selectedSablonCode}-${activeDosyaId}.pdf`
      })
      if (res?.success) {
        await dialogs.alert({
          title: 'Test E-Postası Gönderildi',
          message: `Kontrol e-postası ${targetEmail} adresine iletildi. Gerçek gönderim için alıcı listesini onaylayabilirsiniz.`,
          variant: 'info'
        })
      } else {
        await dialogs.alert({
          title: 'Test Gönderimi Başarısız',
          message: res?.error || 'E-posta gönderilemedi.',
          variant: 'warning'
        })
      }
    } finally {
      setSendingTest(false)
    }
  }

  const handleConfirmAndSendEmails = async () => {
    if (!activeDosyaId) return
    const ipc = (window as any).electron?.ipcRenderer
    if (!ipc) return

    const belgeAdi = selectedSablon?.ad || selectedSablonCode
    const targets = confirmRows
      .filter((r) => r.included && r.email.trim().includes('@'))
      .map((r) => ({
        name: r.name,
        aliciAdi: r.aliciAdi.trim() || r.name,
        email: r.email.trim()
      }))

    if (targets.length === 0) {
      await dialogs.alert({
        title: 'E-Posta Adresi Eksik',
        message: 'Seçili satırlarda geçerli e-posta adresi bulunamadı.',
        variant: 'warning'
      })
      return
    }

    setSendingMail(true)
    const sentRecords: Array<{
      dosyaId: number
      templateCode: string
      belgeAdi: string
      aliciTipi: RecipientType
      aliciAdi: string
      belgeAdedi: number
      kanal: DistributionChannel
      durum: DistributionRecord['durum']
      yanitNotu?: string
    }> = []
    const errors: string[] = []

    try {
      for (const target of targets) {
        const htmlBody = renderHbsEmailTemplate(hbsTemplate, {
          kurumAdi: institutionName || 'Kurumumuz',
          dosyaNo: activeDosya?.temin_no || `DT-${activeDosyaId}`,
          dosyaKonusu: activeDosya?.konu || 'Doğrudan Temin Alımı',
          belgeAdi,
          firmaAdi: target.aliciAdi,
          sonTeklifTarihi: activeDosya?.son_teklif_tarihi || '',
          ozelNot,
          tarih: new Date().toLocaleDateString('tr-TR')
        })

        const pdfHtml = attachPdf ? String(selectedSablon?.icerik || htmlBody) : undefined

        const res = await ipc.invoke('email:send-firm-distribution', {
          to: target.email,
          subject: `${activeDosya?.temin_no || `DT-${activeDosyaId}`} — ${belgeAdi}`,
          html: htmlBody,
          pdfHtml,
          pdfFileName: `${selectedSablonCode}-${activeDosyaId}.pdf`
        })

        if (res?.success) {
          sentRecords.push({
            dosyaId: activeDosyaId,
            templateCode: selectedSablonCode,
            belgeAdi,
            aliciTipi,
            aliciAdi: `${target.name}${target.aliciAdi !== target.name ? ` (${target.aliciAdi})` : ''}`,
            belgeAdedi: Math.max(1, belgeAdedi),
            kanal: 'elektronik',
            durum: 'gonderildi',
            yanitNotu: `E-posta gönderildi (${target.email})`
          })
        } else {
          errors.push(`${target.name}: ${res?.error || 'Gönderilemedi'}`)
        }
      }

      if (sentRecords.length > 0) {
        const next = distributionService.createBatch(sentRecords)
        onDistributionsChange(next.filter((r) => r.dosyaId === activeDosyaId))
      }

      setConfirmModalOpen(false)

      if (errors.length > 0) {
        await dialogs.alert({
          title: 'E-Posta Gönderim Sonucu',
          message: `${sentRecords.length} gönderim başarılı.\nHatalar:\n${errors.join('\n')}`,
          variant: 'warning'
        })
      } else {
        await dialogs.alert({
          title: 'E-Postalar Gönderildi',
          message: `${sentRecords.length} alıcıya resmî (.hbs) dağıtım e-postası gönderildi.`,
          variant: 'info'
        })
      }
    } finally {
      setSendingMail(false)
    }
  }

  const handleMarkStatus = (id: string, durum: DistributionRecord['durum']) => {
    const yanitNotu =
      durum === 'yanit_alindi' ? prompt('Yanıt / teslim notu (opsiyonel):') || undefined : undefined
    const next = distributionService.updateStatus(id, durum, yanitNotu)
    onDistributionsChange(activeDosyaId ? next.filter((r) => r.dosyaId === activeDosyaId) : next)
  }

  return (
    <div className="space-y-5">
      <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
        <h3 className="text-xs font-extrabold text-slate-800 dark:text-slate-100">
          Yeni Belge Dağıtım Kaydı (Yazdırmadan Bağımsız Dağıtım Takibi)
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block text-slate-500 mb-1">Dağıtılacak Belge</label>
            <select
              value={selectedSablonCode}
              onChange={(e) => setSelectedSablonCode(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              {sablons.map((s) => {
                const code = String(s.dosya_adi || '').replace(/\.html$/, '')
                return (
                  <option key={s.id} value={code}>
                    {s.ad}
                  </option>
                )
              })}
            </select>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Alıcı Türü</label>
            <select
              value={aliciTipi}
              onChange={(e) => setAliciTipi(e.target.value as RecipientType)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="firma">İstekli Firma</option>
              <option value="birim">Kurum İçi Birim</option>
              <option value="komisyon">Komisyon Heyeti</option>
              <option value="personel">Görevli Personel</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Dağıtım Kanalı</label>
            <select
              value={kanal}
              onChange={(e) => setKanal(e.target.value as DistributionChannel)}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            >
              <option value="elektronik">Elektronik Gönderim</option>
              <option value="yazdirma">Fiziksel Yazdırma</option>
              <option value="her_ikisi">Her İkisi</option>
            </select>
          </div>

          <div>
            <label className="block text-slate-500 mb-1">Alıcı Başına Belge Adedi</label>
            <input
              type="number"
              min={1}
              max={20}
              value={belgeAdedi}
              onChange={(e) => setBelgeAdedi(Math.max(1, Number(e.target.value) || 1))}
              className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
            />
          </div>
        </div>

        {invitedFirms.length > 0 && (
          <div className="space-y-1.5">
            <span className="text-[11px] font-bold text-slate-500">
              Dosyadaki İstekli Firmalar ({invitedFirms.length}):
            </span>
            <div className="flex flex-wrap gap-2">
              {invitedFirms.map((f: any) => {
                const name = f.unvan || f.firma_adi || `Firma #${f.id}`
                const checked = selectedRecipients.includes(name)
                return (
                  <button
                    key={f.id || name}
                    type="button"
                    onClick={() => toggleRecipient(name)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer ${
                      checked
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {name}
                    {f.email ? (
                      ` (${f.email})`
                    ) : (
                      <span className={checked ? 'text-amber-200' : 'text-amber-600'}>
                        {' '}
                        (e-posta eksik)
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={customRecipient}
            onChange={(e) => setCustomRecipient(e.target.value)}
            placeholder="Ek alıcı (firma, birim veya kişi adı)..."
            className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
          />
          {(kanal === 'elektronik' || kanal === 'her_ikisi') && (
            <input
              type="email"
              value={customEmail}
              onChange={(e) => setCustomEmail(e.target.value)}
              placeholder="Ek alıcı e-posta (firma@ornek.com)..."
              className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />
          )}
          <button
            type="button"
            disabled={!activeDosyaId}
            onClick={handleCreateDistribution}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Dağıtımı Kaydet</span>
          </button>
          {(kanal === 'elektronik' || kanal === 'her_ikisi') && (
            <>
              <button
                type="button"
                onClick={() => setShowHbsPanel(!showHbsPanel)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer"
              >
                <Code2 className="w-3.5 h-3.5 text-indigo-500" />
                <span>{showHbsPanel ? '.hbs Şablonu Gizle' : '.hbs Mail Şablonu'}</span>
              </button>
              <button
                type="button"
                disabled={!activeDosyaId || sendingMail}
                onClick={handleOpenSendConfirm}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{sendingMail ? 'Gönderiliyor...' : 'Kontrol Et & Gönder (SMTP)'}</span>
              </button>
            </>
          )}
        </div>

        {showHbsPanel && (kanal === 'elektronik' || kanal === 'her_ikisi') && (
          <div className="mt-3 p-3.5 rounded-xl border border-indigo-200/70 dark:border-indigo-800/60 bg-indigo-50/40 dark:bg-indigo-950/20 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-extrabold text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                <Code2 className="w-4 h-4 text-indigo-600" />
                <span>Resmî Firma E-Posta Şablonu (.hbs)</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <label className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={attachPdf}
                    onChange={(e) => setAttachPdf(e.target.checked)}
                    className="rounded accent-blue-600"
                  />
                  <span>PDF Eki Oluştur ve Ekle</span>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setHbsTemplate(DEFAULT_FIRM_EMAIL_HBS)
                    void saveFirmEmailHbsTemplate(DEFAULT_FIRM_EMAIL_HBS)
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Varsayılan</span>
                </button>
                <button
                  type="button"
                  onClick={() => void saveFirmEmailHbsTemplate(hbsTemplate)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer"
                >
                  <Save className="w-3 h-3" />
                  <span>Şablonu Kaydet</span>
                </button>
              </div>
            </div>

            <input
              type="text"
              value={ozelNot}
              onChange={(e) => setOzelNot(e.target.value)}
              placeholder="E-postaya eklenecek özel not ({{ozelNot}})..."
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <div>
                <div className="text-[11px] font-bold text-slate-500 mb-1">
                  Handlebars (.hbs) Kaynak — Değişkenler: {'{{kurumAdi}}'}, {'{{dosyaNo}}'}, {'{{dosyaKonusu}}'}, {'{{belgeAdi}}'}, {'{{firmaAdi}}'}, {'{{sonTeklifTarihi}}'}, {'{{ozelNot}}'}
                </div>
                <textarea
                  rows={10}
                  value={hbsTemplate}
                  onChange={(e) => setHbsTemplate(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px] font-mono"
                />
              </div>
              <div>
                <div className="text-[11px] font-bold text-slate-500 mb-1 flex items-center gap-1">
                  <Eye className="w-3 h-3" />
                  <span>Canlı E-Posta Önizlemesi ({previewFirmaName})</span>
                </div>
                <div
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white p-3 max-h-[240px] overflow-y-auto text-xs"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(renderedEmailPreview) }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 text-xs font-extrabold text-slate-800 dark:text-slate-100">
          Dağıtım Geçmişi ({distributions.length})
        </div>
        {distributions.length === 0 ? (
          <p className="p-4 text-xs text-slate-400 italic">Bu dosyaya ait dağıtım kaydı yok.</p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {distributions.map((d) => (
              <div
                key={d.id}
                className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-bold text-slate-800 dark:text-slate-100">
                    {d.belgeAdi} → {d.aliciAdi} ({d.belgeAdedi} adet)
                  </div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-2">
                    {d.kanal === 'elektronik' ? (
                      <Mail className="w-3 h-3" />
                    ) : (
                      <Printer className="w-3 h-3" />
                    )}
                    <span>{d.kanal}</span>
                    <span>· {new Date(d.gonderimTarihi).toLocaleString('tr-TR')}</span>
                    {d.yanitNotu && <span>· Not: {d.yanitNotu}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleMarkStatus(d.id, 'gonderildi')}
                    className="px-2 py-1 rounded bg-blue-50 text-blue-700 font-bold cursor-pointer"
                  >
                    Gönderildi
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMarkStatus(d.id, 'yanit_alindi')}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-50 text-emerald-700 font-bold cursor-pointer"
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Yanıt Alındı</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Gönderim Öncesi Onay, Alıcı Düzenleme ve Test E-Postası Modalı */}
      {confirmModalOpen && (
        <div
          className="fixed inset-0 z-[9999] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !sendingMail && setConfirmModalOpen(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between">
              <div>
                <h4 className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                  E-Posta Gönderim Onayı &amp; Kontrolü
                </h4>
                <p className="text-[11px] text-slate-500">
                  Konu: <strong>{activeDosya?.temin_no || `DT-${activeDosyaId}`} — {selectedSablon?.ad || selectedSablonCode}</strong>
                  {' · '}Ek PDF: <strong>{attachPdf ? 'Eklenecek' : 'Eklenmeyecek'}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                disabled={sendingMail}
                className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="space-y-2">
                <div className="font-bold text-slate-700 dark:text-slate-200">
                  Alıcı Listesi (Alıcı adını ve eksik e-postayı doğrudan burada düzenleyebilirsiniz)
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-950 text-slate-500 font-bold">
                      <tr>
                        <th className="p-2.5 w-8">Seç</th>
                        <th className="p-2.5">Firma / Kurum</th>
                        <th className="p-2.5">Alıcı Adı (Hitap)</th>
                        <th className="p-2.5">E-Posta Adresi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {confirmRows.map((row, idx) => {
                        const missingEmail = !row.email.trim().includes('@')
                        return (
                          <tr key={row.key}>
                            <td className="p-2.5">
                              <input
                                type="checkbox"
                                checked={row.included}
                                onChange={(e) =>
                                  setConfirmRows((prev) =>
                                    prev.map((r, i) =>
                                      i === idx ? { ...r, included: e.target.checked } : r
                                    )
                                  )
                                }
                              />
                            </td>
                            <td className="p-2.5 font-semibold text-slate-700 dark:text-slate-200">
                              {row.name}
                            </td>
                            <td className="p-2.5">
                              <input
                                type="text"
                                value={row.aliciAdi}
                                onChange={(e) =>
                                  setConfirmRows((prev) =>
                                    prev.map((r, i) =>
                                      i === idx ? { ...r, aliciAdi: e.target.value } : r
                                    )
                                  )
                                }
                                placeholder="Alıcı / yetkili adı..."
                                className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                              />
                            </td>
                            <td className="p-2.5">
                              <input
                                type="email"
                                value={row.email}
                                onChange={(e) =>
                                  setConfirmRows((prev) =>
                                    prev.map((r, i) =>
                                      i === idx ? { ...r, email: e.target.value } : r
                                    )
                                  )
                                }
                                placeholder="firma@ornek.com"
                                className={`w-full px-2 py-1 rounded border bg-white dark:bg-slate-950 ${
                                  row.included && missingEmail
                                    ? 'border-amber-400 focus:ring-amber-400'
                                    : 'border-slate-200 dark:border-slate-700'
                                }`}
                              />
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                {confirmRows.some((r) => r.included && !r.email.trim().includes('@')) && (
                  <div className="flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-400">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      E-posta adresi boş olan satırlar gönderim sırasında atlanacaktır.
                    </span>
                  </div>
                )}
              </div>

              {/* Test E-Postası Gönderim Kutusu */}
              <div className="p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/60 flex flex-wrap items-center gap-2">
                <span className="font-bold text-blue-900 dark:text-blue-200 shrink-0">
                  Önce Test Maili ile Kontrol Et:
                </span>
                <input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="kendim@kurum.gov.tr"
                  className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded-lg border border-blue-200 dark:border-blue-700 bg-white dark:bg-slate-950 text-xs"
                />
                <button
                  type="button"
                  disabled={sendingTest || !testEmail.trim()}
                  onClick={() => void handleSendTestEmail()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold cursor-pointer disabled:opacity-40"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>{sendingTest ? 'Gönderiliyor...' : 'Test Gönder'}</span>
                </button>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between">
              <span className="text-[11px] text-slate-500">
                Gönderilecek geçerli alıcı:{' '}
                <strong>
                  {confirmRows.filter((r) => r.included && r.email.trim().includes('@')).length}
                </strong>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={sendingMail}
                  onClick={() => setConfirmModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer"
                >
                  İptal
                </button>
                <button
                  type="button"
                  disabled={
                    sendingMail ||
                    confirmRows.filter((r) => r.included && r.email.trim().includes('@')).length ===
                      0
                  }
                  onClick={() => void handleConfirmAndSendEmails()}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer disabled:opacity-40"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{sendingMail ? 'Gönderiliyor...' : 'Onayla ve Gönder'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
