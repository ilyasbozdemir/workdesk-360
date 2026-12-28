import React from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  Lock,
  LockOpen,
  Printer,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { formatIsoToTrDate } from "../../../../shared/monthlyClosingRule";
import { formatTRY } from "../../utils/formatters";
import { useDosyaKapatmaMerkeziScreen } from "./index.hooks";

export default function DosyaKapatmaMerkeziScreen(): React.JSX.Element {
  const {
    loading,
    busyId,
    error,
    setError,
    statusMessage,
    setStatusMessage,
    activeTab,
    setActiveTab,
    searchTerm,
    setSearchTerm,
    selectedIds,
    ekapEditing,
    ekapNoInput,
    setEkapNoInput,
    ekapSentInput,
    setEkapSentInput,
    closingInfo,
    timingBadge,
    printMap,
    stats,
    filteredItems,
    filterTabs,
    loadDossiers,
    handleOpenDossier,
    handleOpenPrintCenter,
    handleToggleLock,
    handleCloseAndLock,
    handleBulkCloseAndLock,
    openEkapEditor,
    closeEkapEditor,
    saveEkapInfo,
    toggleSelect,
  } = useDosyaKapatmaMerkeziScreen();

  return (
    <div className="flex flex-col gap-5 w-full max-w-412.5 mx-auto pb-12 text-slate-800 dark:text-slate-100">
      {/* Üst Başlık ve Kural Kartı */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-blue-600/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <CalendarClock className="w-6 h-6" />
          </div>
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-black text-slate-900 dark:text-white">
                Dosya Kapatma &amp; EKAP Hazırlık Merkezi
              </h1>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${timingBadge.cls}`}
              >
                {timingBadge.label} • {closingInfo.deadlineTr}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              <strong>Kural:</strong> {closingInfo.ruleSummary}
              {closingInfo.wasShifted && (
                <span className="ml-1 text-amber-700 dark:text-amber-400 font-semibold">
                  (Normal tarih: {formatIsoToTrDate(closingInfo.rawTenthIso)})
                </span>
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => void handleBulkCloseAndLock()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Seçilileri Kapat &amp; Kilitle ({selectedIds.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadDossiers()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
            />
            <span>Yenile</span>
          </button>
        </div>
      </div>

      {/* Durum Mesajları */}
      {error && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-4 py-2.5 text-xs font-semibold text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {statusMessage && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Özet KPI Kartları */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="rounded-2xl border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/25 p-3.5">
          <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
            Önceki Dönem Açık
          </div>
          <div className="text-2xl font-black text-rose-700 dark:text-rose-300 mt-1">
            {stats.prior}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Toplam Açık Dosya
          </div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
            {stats.unclosed}
          </div>
        </div>
        <div className="rounded-2xl border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/25 p-3.5">
          <div className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
            Eksik Bilgili
          </div>
          <div className="text-2xl font-black text-amber-700 dark:text-amber-300 mt-1">
            {stats.missing}
          </div>
        </div>
        <div className="rounded-2xl border border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/60 dark:bg-indigo-950/25 p-3.5">
          <div className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
            EKAP Bekleyen
          </div>
          <div className="text-2xl font-black text-indigo-700 dark:text-indigo-300 mt-1">
            {stats.ekapPending}
          </div>
        </div>
        <div className="rounded-2xl border border-sky-200/80 dark:border-sky-900/60 bg-sky-50/60 dark:bg-sky-950/25 p-3.5">
          <div className="text-[11px] font-semibold text-sky-700 dark:text-sky-300">
            Yazdırılmamış
          </div>
          <div className="flex items-baseline gap-1.5 mt-1">
            <span className="text-2xl font-black text-sky-700 dark:text-sky-300">
              {stats.unprinted}
            </span>
            {stats.totalPrintedDocs > 0 && (
              <span className="text-[10px] font-semibold text-sky-600/80 dark:text-sky-400/80">
                ({stats.totalPrintedDocs} belge yazdırıldı)
              </span>
            )}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/25 p-3.5">
          <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
            Kilitli / Kapalı
          </div>
          <div className="text-2xl font-black text-emerald-700 dark:text-emerald-300 mt-1">
            {stats.locked}
          </div>
        </div>
      </div>

      {/* Filtre ve Arama Çubuğu */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? "bg-blue-600 text-white border-blue-600"
                  : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Dosya no, konu veya DTN ara..."
            className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>
      </div>

      {/* Dosya Listesi */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
        {loading ? (
          <div className="p-10 text-center text-xs text-slate-400">
            Dosyalar yükleniyor...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">
            Seçili filtreye uygun dosya bulunmuyor.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                  <th className="py-3 px-3 w-8"></th>
                  <th className="py-3 px-3">Dosya</th>
                  <th className="py-3 px-3">Tarih</th>
                  <th className="py-3 px-3 text-right">Yaklaşık Maliyet</th>
                  <th className="py-3 px-3">Eksikler / Durum</th>
                  <th className="py-3 px-3">Belge / Yazdırma</th>
                  <th className="py-3 px-3">EKAP</th>
                  <th className="py-3 px-3 text-right">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filteredItems.map((item) => {
                  const isBusy = busyId === item.id;
                  const isSelected = selectedIds.includes(item.id);
                  const pInfo = printMap.get(item.id) ?? {
                    readyCount: item.readyCount,
                    queuedCount: 0,
                    printedCount: 0,
                    lastPrintedAt: null,
                  };
                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 px-3">
                        <input
                          type="checkbox"
                          disabled={item.isLocked}
                          checked={isSelected}
                          onChange={() => toggleSelect(item.id)}
                          className="rounded border-slate-300 cursor-pointer disabled:opacity-40"
                        />
                      </td>
                      <td className="py-3 px-3 min-w-[200px]">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-600 dark:text-slate-300">
                            {item.teminNo}
                          </span>
                          {item.isPriorPeriod &&
                            !item.isClosed &&
                            !item.isLocked && (
                              <span className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                                Önceki Dönem
                              </span>
                            )}
                          {item.isLocked && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-bold">
                              <Lock className="w-2.5 h-2.5" />
                              Kilitli
                            </span>
                          )}
                        </div>
                        <div className="font-semibold text-slate-900 dark:text-white truncate max-w-xs mt-0.5">
                          {item.subject}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {item.periodDisplay}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold whitespace-nowrap">
                        {item.amount > 0 ? formatTRY(item.amount) : "—"}
                      </td>
                      <td className="py-3 px-3">
                        {item.isLocked ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Kapatıldı &amp; Kilitli
                          </span>
                        ) : item.missingItems.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {item.missingItems.map((m) => (
                              <span
                                key={m}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60 text-[10px] font-semibold"
                              >
                                <AlertTriangle className="w-2.5 h-2.5" />
                                {m}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Kilide &amp; EKAP&apos;a Hazır
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleOpenPrintCenter(item)}
                          className="text-left group cursor-pointer"
                          title="Yazdırma ve denetim merkezinde aç"
                        >
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border transition-colors ${
                                pInfo.printedCount > 0
                                  ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 group-hover:bg-emerald-100 dark:group-hover:bg-emerald-900/50"
                                  : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700 group-hover:bg-slate-200 dark:group-hover:bg-slate-700"
                              }`}
                            >
                              <Printer className="w-3 h-3" />
                              {pInfo.printedCount > 0
                                ? `${pInfo.printedCount} yazdırıldı`
                                : "Yazdırılmadı"}
                            </span>
                            {pInfo.readyCount > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[10px] font-semibold">
                                {pInfo.readyCount} hazır
                              </span>
                            )}
                            {pInfo.queuedCount > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[10px] font-semibold">
                                {pInfo.queuedCount} kuyrukta
                              </span>
                            )}
                          </div>
                          {pInfo.lastPrintedAt && (
                            <div className="text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-0.5">
                              Son:{" "}
                              {new Date(pInfo.lastPrintedAt).toLocaleString(
                                "tr-TR",
                                {
                                  day: "2-digit",
                                  month: "2-digit",
                                  year: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                },
                              )}
                            </div>
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        {item.ekapNo && item.isEkapSent ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold">
                            <ShieldCheck className="w-3 h-3" />
                            {item.ekapNo}
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={item.isLocked}
                            onClick={() => openEkapEditor(item)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[10px] font-bold cursor-pointer disabled:opacity-40"
                          >
                            <ShieldCheck className="w-3 h-3" />
                            <span>
                              {item.ekapNo
                                ? "Bildirimi İşaretle"
                                : "EKAP No Gir"}
                            </span>
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenDossier(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold cursor-pointer"
                            title="Dosyayı aç ve eksikleri gider"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>Eksikleri Gider</span>
                          </button>

                          {item.isLocked ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleToggleLock(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              <LockOpen className="w-3 h-3" />
                              <span>Kilidi Aç</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleCloseAndLock(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                            >
                              <Lock className="w-3 h-3" />
                              <span>Kapat &amp; Kilitle</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* EKAP Bilgi Güncelleme Modalı */}
      {ekapEditing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-black text-slate-900 dark:text-white">
                EKAP Bilgisi — {ekapEditing.teminNo}
              </h2>
              <button
                type="button"
                onClick={closeEkapEditor}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  EKAP Doğrudan Temin Numarası (DTN)
                </label>
                <input
                  type="text"
                  value={ekapNoInput}
                  onChange={(e) => setEkapNoInput(e.target.value)}
                  placeholder="Örn: 2026/123456"
                  className="w-full h-9 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ekapSentInput}
                  onChange={(e) => setEkapSentInput(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>EKAP sonuç / kayıt bildirimi tamamlandı</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeEkapEditor}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={busyId === ekapEditing.id}
                onClick={() => void saveEkapInfo()}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Kaydet
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
