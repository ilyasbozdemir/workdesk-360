import React, { useMemo, useState } from 'react'
import { Calculator, FilePlus2, CheckCircle2, AlertCircle } from 'lucide-react'
import { formatKurus, type PlanTipi } from '../../../shared/types'
import {
  calculateTaxDeductionSummary,
  parseTurkishMoney
} from '@temin360/direct-procurement-core'

interface Props {
  planTipi: PlanTipi
  onCreatedDraft: () => void
}

export const TaxDeductionsScreen: React.FC<Props> = ({ planTipi, onCreatedDraft }) => {
  const [brutInput, setBrutInput] = useState('45000')
  const [kdvOran, setKdvOran] = useState(20)
  const [tevkifatPay, setTevkifatPay] = useState(0) // 0, 2, 5, 7, 9 (/10)
  const [damgaAktif, setDamgaAktif] = useState(true)
  const [kararPuluAktif, setKararPuluAktif] = useState(false)
  const [aciklama, setAciklama] = useState('Doğrudan temin malzeme alımı tahakkuku')
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null)

  const calc = useMemo(() => {
    const summary = calculateTaxDeductionSummary({
      matrah: parseTurkishMoney(brutInput),
      kdvOrani: kdvOran,
      tevkifatPay,
      odemeDamgaVergisiUygula: damgaAktif,
      kararPuluUygula: kararPuluAktif
    })
    return {
      matrah: summary.matrah.toCentsNumber(),
      kdv: summary.kdv.toCentsNumber(),
      brut: summary.brut.toCentsNumber(),
      damga: summary.odemeDamgaVergisi.toCentsNumber(),
      kararPulu: summary.kararPulu.toCentsNumber(),
      tevkifat: summary.tevkifEdilenKdv.toCentsNumber(),
      toplamKesinti: summary.toplamKesinti.toCentsNumber(),
      netOdenecek: summary.netOdenecek.toCentsNumber()
    }
  }, [brutInput, kdvOran, tevkifatPay, damgaAktif, kararPuluAktif])

  const handleCreateOebDraft = async () => {
    setStatus(null)
    if (calc.brut <= 0) {
      setStatus({ type: 'err', msg: 'Geçerli bir KDV hariç tutar giriniz.' })
      return
    }
    try {
      const satirlar =
        planTipi === 'kamu'
          ? [
              { hesap_kodu: '630.03.02', borc_kurus: calc.brut, alacak_kurus: 0, aciklama: 'Gider tahakkuku (KDV dahil)' },
              ...(calc.damga + calc.kararPulu > 0
                ? [{ hesap_kodu: '360.01', borc_kurus: 0, alacak_kurus: calc.damga + calc.kararPulu, aciklama: 'Damga vergisi / Karar pulu' }]
                : []),
              ...(calc.tevkifat > 0
                ? [{ hesap_kodu: '360.02', borc_kurus: 0, alacak_kurus: calc.tevkifat, aciklama: `KDV Tevkifatı (${tevkifatPay}/10)` }]
                : []),
              { hesap_kodu: '103.02', borc_kurus: 0, alacak_kurus: calc.netOdenecek, aciklama: 'Gönderme emri net ödeme' }
            ]
          : [
              { hesap_kodu: '770.01', borc_kurus: calc.matrah, alacak_kurus: 0, aciklama: 'Gider matrahı' },
              ...(calc.kdv > 0
                ? [{ hesap_kodu: '191', borc_kurus: calc.kdv, alacak_kurus: 0, aciklama: `İndirilecek KDV (%${kdvOran})` }]
                : []),
              ...(calc.damga + calc.kararPulu + calc.tevkifat > 0
                ? [{ hesap_kodu: '360', borc_kurus: 0, alacak_kurus: calc.damga + calc.kararPulu + calc.tevkifat, aciklama: 'Vergi kesintileri' }]
                : []),
              { hesap_kodu: '102', borc_kurus: 0, alacak_kurus: calc.netOdenecek, aciklama: 'Net banka ödemesi' }
            ]

      const fis = await window.muhasebeApi.createDraftEntry({
        tarih: new Date().toISOString().slice(0, 10),
        plan_tipi: planTipi,
        fis_turu: planTipi === 'kamu' ? 'oeb' : 'mahsup',
        aciklama: aciklama.trim() || 'Vergi/Kesinti hesaplı otomatik taslak fiş',
        satirlar
      })

      setStatus({
        type: 'ok',
        msg: `Taslak fiş (#${fis.id}) oluşturuldu! Borç = Alacak = ${formatKurus(calc.brut)}.`
      })
      onCreatedDraft()
    } catch (err) {
      setStatus({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Taslak fiş oluşturulamadı.'
      })
    }
  }

  return (
    <div className="space-y-5">
      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
            <Calculator size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Vergi, Karar Pulu &amp; Tevkifat Hesabı
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20">
                ‰ 9,48
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Kesintileri hesaplayın ve tek tıkla dengeli (Borç = Alacak) ÖEB/Mahsup yevmiye taslak fişi üretin.
            </p>
          </div>
        </div>
      </div>

      {status && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs ${
            status.type === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {status.type === 'ok' ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
          <span>{status.msg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="text-sm font-bold text-slate-900 dark:text-white">Girdi Parametreleri</div>
          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                KDV Hariç Tutar (Matrah TL)
              </label>
              <input
                value={brutInput}
                onChange={(e) => setBrutInput(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm font-mono text-right"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">KDV Oranı</label>
                <select
                  value={kdvOran}
                  onChange={(e) => setKdvOran(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                >
                  <option value={0}>%0 (İstisna)</option>
                  <option value={1}>%1</option>
                  <option value={10}>%10</option>
                  <option value={20}>%20</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  KDV Tevkifatı
                </label>
                <select
                  value={tevkifatPay}
                  onChange={(e) => setTevkifatPay(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
                >
                  <option value={0}>Tevkifat Yok</option>
                  <option value={2}>2/10</option>
                  <option value={5}>5/10</option>
                  <option value={7}>7/10</option>
                  <option value={9}>9/10</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-1 text-xs">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={damgaAktif}
                  onChange={(e) => setDamgaAktif(e.target.checked)}
                />
                <span>Damga Vergisi (‰ 9,48)</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={kararPuluAktif}
                  onChange={(e) => setKararPuluAktif(e.target.checked)}
                />
                <span>Karar Pulu (‰ 5,69)</span>
              </label>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Oluşacak Fiş Açıklaması
              </label>
              <input
                value={aciklama}
                onChange={(e) => setAciklama(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs"
              />
            </div>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4">
          <div className="space-y-2.5 text-xs">
            <div className="text-sm font-bold text-slate-900 dark:text-white mb-2">
              Hesaplama &amp; Kesinti Özeti
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">Matrah (KDV Hariç)</span>
              <span className="font-mono font-semibold">{formatKurus(calc.matrah)}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-500">KDV (%{kdvOran})</span>
              <span className="font-mono font-semibold">{formatKurus(calc.kdv)}</span>
            </div>
            <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
              <span className="text-slate-700 dark:text-slate-300 font-semibold">Brüt Toplam</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {formatKurus(calc.brut)}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-rose-500">Damga Vergisi (‰ 9,48)</span>
              <span className="font-mono text-rose-500">-{formatKurus(calc.damga)}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-rose-500">Karar Pulu (‰ 5,69)</span>
              <span className="font-mono text-rose-500">-{formatKurus(calc.kararPulu)}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
              <span className="text-rose-500">KDV Tevkifatı ({tevkifatPay}/10)</span>
              <span className="font-mono text-rose-500">-{formatKurus(calc.tevkifat)}</span>
            </div>
            <div className="flex justify-between pt-2 text-sm font-black">
              <span className="text-emerald-600 dark:text-emerald-400">Net Ödenecek</span>
              <span className="font-mono text-emerald-600 dark:text-emerald-400">
                {formatKurus(calc.netOdenecek)}
              </span>
            </div>
          </div>

          <button
            onClick={handleCreateOebDraft}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 px-4 text-xs font-bold text-white hover:bg-emerald-500 transition"
          >
            <FilePlus2 size={15} />
            Tek Tıkla {planTipi === 'kamu' ? 'ÖEB' : 'Mahsup'} Taslak Fişi Oluştur
          </button>
        </div>
      </div>
    </div>
  )
}
