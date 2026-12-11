import { create } from 'zustand'

export type DiagnosticEkran = 'hazirlik' | 'piyasa' | 'siparis' | 'kabul' | 'genel'
export type DiagnosticSeviye = 'ONARILDI' | 'UYARI' | 'HATA'

export interface DiagnosticEvent {
  id: string
  dosyaId: number | null
  ekran: DiagnosticEkran
  seviye: DiagnosticSeviye
  baslik: string
  detay?: string
  tarih: string
}

interface DiagnosticsState {
  events: DiagnosticEvent[]
  addEvent: (ev: Omit<DiagnosticEvent, 'id' | 'tarih'>) => void
  clearForScreen: (dosyaId: number | null, ekran: DiagnosticEkran) => void
  clearAll: () => void
}

export const useDossierDiagnosticsStore = create<DiagnosticsState>((set) => ({
  events: [],
  addEvent: (ev) =>
    set((state) => {
      const duplicate = state.events.find(
        (x) =>
          x.dosyaId === ev.dosyaId &&
          x.ekran === ev.ekran &&
          x.baslik === ev.baslik &&
          x.detay === ev.detay
      )
      if (duplicate) return state
      const item: DiagnosticEvent = {
        ...ev,
        id: `diag_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        tarih: new Date().toISOString()
      }
      return { events: [item, ...state.events].slice(0, 120) }
    }),
  clearForScreen: (dosyaId, ekran) =>
    set((state) => ({
      events: state.events.filter((e) => !(e.dosyaId === dosyaId && e.ekran === ekran))
    })),
  clearAll: () => set({ events: [] })
}))

export function recordDiagnosticEvent(ev: Omit<DiagnosticEvent, 'id' | 'tarih'>): void {
  useDossierDiagnosticsStore.getState().addEvent(ev)
  const ipc = typeof window !== 'undefined' ? (window as any).electron?.ipcRenderer : undefined
  if (!ipc) return
  const logType = ev.seviye === 'HATA' ? 'error' : ev.seviye === 'UYARI' ? 'warning' : 'info'
  const logTitle = `[${ev.seviye} · ${ev.ekran}] ${ev.baslik}`
  const logMessage = ev.detay
    ? `${ev.detay}${ev.dosyaId ? ` (Dosya #${ev.dosyaId})` : ''}`
    : ev.dosyaId
      ? `Dosya #${ev.dosyaId}`
      : ev.baslik
  void ipc
    .invoke(
      'db:run',
      `INSERT INTO LOG_SystemLog (title, message, type, created_at) VALUES (?, ?, ?, CURRENT_TIMESTAMP)`,
      [logTitle, logMessage, logType]
    )
    .catch(() => undefined)
}

/**
 * Dosya açılışında/yüklenmesinde güvenli, deterministik tutarsızlıkları tespit eder:
 * 1) Kalem sıra numaralarında (#2 kalıp #1 silinmesi gibi) boşluk varsa `1..N` olarak UPDATE ile düzeltir (ID bozmaz).
 * 2) Kayıtlı `yaklasik_maliyet > 0` iken `DATA_TeminKalemTeklif` satırı yoksa kullanıcıyı uyarır.
 */
export async function runDossierSelfHeal(dosyaId: number): Promise<void> {
  if (!dosyaId) return
  const ipc = typeof window !== 'undefined' ? (window as any).electron?.ipcRenderer : undefined
  if (!ipc) return

  try {
    const [kalemRes, bidCountRes, dosyaRes] = await Promise.all([
      ipc.invoke(
        'db:query',
        'SELECT id, sira_no FROM DATA_TeminKalem WHERE temin_dosya_id = ? ORDER BY COALESCE(sira_no, id) ASC, id ASC',
        [dosyaId]
      ),
      ipc.invoke(
        'db:query',
        'SELECT COUNT(*) as cnt, COALESCE(SUM(birim_fiyat), 0) as totalPrice FROM DATA_TeminKalemTeklif WHERE temin_dosya_id = ? AND birim_fiyat > 0',
        [dosyaId]
      ),
      ipc.invoke(
        'db:query',
        'SELECT yaklasik_maliyet FROM DATA_TeminDosyasi WHERE id = ?',
        [dosyaId]
      )
    ])

    // 1. Kalem sıra numarası boşluğu onarımı (#2 görünüp #1 olmaması durumu)
    if (kalemRes?.success && Array.isArray(kalemRes.data) && kalemRes.data.length > 0) {
      const rows = kalemRes.data as Array<{ id: number; sira_no: number | null }>
      let needsRenumber = false
      for (let i = 0; i < rows.length; i++) {
        if (Number(rows[i].sira_no) !== i + 1) {
          needsRenumber = true
          break
        }
      }
      if (needsRenumber) {
        for (let i = 0; i < rows.length; i++) {
          await ipc.invoke('db:run', 'UPDATE DATA_TeminKalem SET sira_no = ? WHERE id = ?', [
            i + 1,
            rows[i].id
          ])
        }
        recordDiagnosticEvent({
          dosyaId,
          ekran: 'hazirlik',
          seviye: 'ONARILDI',
          baslik: 'Kalem sıra numaraları otomatik düzenlendi',
          detay: `${rows.length} kalemin sıra numarası 1..${rows.length} olarak güncellendi (mevcut teklif bağlantıları korundu).`
        })
      }
    }

    // 2. Yaklaşık maliyet vs teklif satırı tutarsızlık uyarısı
    const ym = Number(dosyaRes?.data?.[0]?.yaklasik_maliyet || 0)
    const positiveBids = Number(bidCountRes?.data?.[0]?.cnt || 0)
    if (ym > 0 && positiveBids === 0) {
      let auditHint = ''
      try {
        const auditRes = await ipc.invoke(
          'db:query',
          `SELECT table_name, operation_type, timestamp FROM sys_audit_logs
           WHERE table_name IN ('DATA_TeminKalemTeklif', 'DATA_TeminKalem')
             AND operation_type = 'DELETE'
           ORDER BY id DESC LIMIT 1`
        )
        const lastDel = auditRes?.data?.[0]
        if (lastDel) {
          auditHint = ` Son silme kaydı: ${lastDel.table_name} (${lastDel.timestamp}).`
        }
      } catch {
        // sys_audit_logs yoksa sessiz geç
      }
      recordDiagnosticEvent({
        dosyaId,
        ekran: 'piyasa',
        seviye: 'UYARI',
        baslik: 'Kayıtlı yaklaşık maliyet ile kalem teklifleri uyuşmuyor',
        detay: `Dosyada ₺${ym.toLocaleString('tr-TR', { minimumFractionDigits: 2 })} yaklaşık maliyet görünüyor ancak kalem teklif satırı bulunamadı (önceki kalem silme veya eski şema yazımından kaynaklanmış olabilir).${auditHint}`
      })
    }
  } catch {
    // ignore best-effort diagnostics
  }
}
