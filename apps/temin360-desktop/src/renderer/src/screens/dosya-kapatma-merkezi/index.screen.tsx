import React, { useEffect, useMemo, useRef } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileCheck2,
  FolderClock,
  FolderOpen,
  Inbox,
  Loader2,
  Lock,
  LockOpen,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { formatIsoToTrDate } from "../../../../shared/monthlyClosingRule";
import { formatTRY } from "../../utils/formatters";
import { useDosyaKapatmaMerkeziScreen } from "./index.hooks";
import type { ClosingFilterTab } from "./index.utils";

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
    toggleSelectAll,
    clearSelection,
  } = useDosyaKapatmaMerkeziScreen();

  const selectAllRef = useRef<HTMLInputElement>(null);

  const selectableIds = useMemo(
    () => filteredItems.filter((item) => !item.isLocked).map((item) => item.id),
    [filteredItems],
  );

  const selectedInViewCount = useMemo(
    () => selectableIds.filter((id) => selectedIds.includes(id)).length,
    [selectableIds, selectedIds],
  );

  const allSelectedInView =
    selectableIds.length > 0 && selectedInViewCount === selectableIds.length;
  const someSelectedInView =
    selectedInViewCount > 0 && selectedInViewCount < selectableIds.length;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelectedInView;
    }
  }, [someSelectedInView]);

  // EKAP modalı Escape tuşu ile kapatma
  useEffect(() => {
    if (!ekapEditing) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeEkapEditor();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [ekapEditing, closeEkapEditor]);

  const closingRate =
    stats.total > 0 ? Math.round((stats.locked / stats.total) * 100) : 0;
  const ekapDoneCount = Math.max(0, stats.total - stats.ekapPending);
  const ekapRate =
    stats.total > 0 ? Math.round((ekapDoneCount / stats.total) * 100) : 0;

  const kpiCards: Array<{
    id: ClosingFilterTab;
    label: string;
    value: number;
    hint: string;
    icon: React.ComponentType<{ className?: string }>;
    tone: string;
    activeRing: string;
    iconTone: string;
  }> = [
    {
      id: "prior",
      label: "Önceki Dönem Açık",
      value: stats.prior,
      hint: "Öncelikli kapanış",
      icon: FolderClock,
      tone: "border-rose-200/80 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 text-rose-700 dark:text-rose-300 hover:border-rose-300 dark:hover:border-rose-700",
      activeRing: "ring-2 ring-rose-500/70 border-rose-400 dark:border-rose-600",
      iconTone: "bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-300",
    },
    {
      id: "all",
      label: "Toplam Açık Dosya",
      value: stats.unclosed,
      hint: `${stats.total} toplam dosya`,
      icon: FolderOpen,
      tone: "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white hover:border-blue-300 dark:hover:border-blue-700",
      activeRing: "ring-2 ring-blue-500/60 border-blue-400 dark:border-blue-600",
      iconTone: "bg-blue-100 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400",
    },
    {
      id: "missing",
      label: "Eksik Bilgili",
      value: stats.missing,
      hint: "Tamamlanmalı",
      icon: AlertTriangle,
      tone: "border-amber-200/80 dark:border-amber-900/60 bg-amber-50/50 dark:bg-amber-950/20 text-amber-800 dark:text-amber-300 hover:border-amber-300 dark:hover:border-amber-700",
      activeRing: "ring-2 ring-amber-500/70 border-amber-400 dark:border-amber-600",
      iconTone: "bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-300",
    },
    {
      id: "ekap",
      label: "EKAP Bekleyen",
      value: stats.ekapPending,
      hint: `%${ekapRate} tamamlandı`,
      icon: ShieldAlert,
      tone: "border-indigo-200/80 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/20 text-indigo-700 dark:text-indigo-300 hover:border-indigo-300 dark:hover:border-indigo-700",
      activeRing: "ring-2 ring-indigo-500/70 border-indigo-400 dark:border-indigo-600",
      iconTone: "bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-300",
    },
    {
      id: "unprinted",
      label: "Yazdırılmamış",
      value: stats.unprinted,
      hint:
        stats.totalPrintedDocs > 0
          ? `${stats.totalPrintedDocs} belge yazdırıldı`
          : "Çıktı alınmadı",
      icon: Printer,
      tone: "border-sky-200/80 dark:border-sky-900/60 bg-sky-50/50 dark:bg-sky-950/20 text-sky-700 dark:text-sky-300 hover:border-sky-300 dark:hover:border-sky-700",
      activeRing: "ring-2 ring-sky-500/70 border-sky-400 dark:border-sky-600",
      iconTone: "bg-sky-100 dark:bg-sky-900/50 text-sky-600 dark:text-sky-300",
    },
    {
      id: "locked",
      label: "Kapatılan / Kilitli",
      value: stats.locked,
      hint: `%${closingRate} kapanış`,
      icon: FileCheck2,
      tone: "border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-700 dark:text-emerald-300 hover:border-emerald-300 dark:hover:border-emerald-700",
      activeRing:
        "ring-2 ring-emerald-500/70 border-emerald-400 dark:border-emerald-600",
      iconTone:
        "bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-300",
    },
  ];

  const hasActiveFilter = activeTab !== "all" || searchTerm.trim().length > 0;

  return (
    <div className="flex flex-col gap-4 w-full max-w-412.5 mx-auto pb-12 text-slate-800 dark:text-slate-100">
      {/* Üst Başlık ve Kural Kartı */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-xs flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-linear-to-br from-blue-600/15 to-indigo-600/15 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0 border border-blue-200/50 dark:border-blue-800/40">
              <CalendarClock className="w-6 h-6" />
            </div>
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg md:text-xl font-black tracking-tight text-slate-900 dark:text-white">
                  Dosya Kapatma &amp; EKAP Hazırlık Merkezi
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${timingBadge.cls}`}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-current opacity-80" />
                  {timingBadge.label} • {closingInfo.deadlineTr}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                <strong className="text-slate-700 dark:text-slate-300">
                  Kural:
                </strong>{" "}
                {closingInfo.ruleSummary}
                {closingInfo.wasShifted && (
                  <span className="ml-1.5 inline-flex items-center px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 font-semibold text-[11px]">
                    Normal tarih: {formatIsoToTrDate(closingInfo.rawTenthIso)}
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

        {/* Kapanış & EKAP İlerleme Özeti */}
        {stats.total > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-600 dark:text-slate-400">
                  Dönem Kapanış İlerlemesi
                </span>
                <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {stats.locked}/{stats.total} (%{closingRate})
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-linear-to-r from-emerald-500 to-teal-500 transition-all duration-500"
                  style={{ width: `${closingRate}%` }}
                />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-600 dark:text-slate-400">
                  EKAP Bildirim Tamamlanma
                </span>
                <span className="font-bold text-indigo-700 dark:text-indigo-400 tabular-nums">
                  {ekapDoneCount}/{stats.total} (%{ekapRate})
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-linear-to-r from-indigo-500 to-blue-500 transition-all duration-500"
                  style={{ width: `${ekapRate}%` }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Durum Mesajları */}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 px-4 py-2.5 text-xs font-semibold text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
            <span className="truncate">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Hata mesajını kapat"
            className="p-0.5 rounded hover:bg-rose-100 dark:hover:bg-rose-900/50 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span className="truncate">{statusMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            aria-label="Bilgi mesajını kapat"
            className="p-0.5 rounded hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Tıklanabilir Özet KPI Kartları */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          const isActive =
            card.id === "all" ? activeTab === "all" : activeTab === card.id;
          return (
            <button
              key={card.label}
              type="button"
              aria-pressed={isActive}
              onClick={() => setActiveTab(card.id)}
              className={`group text-left rounded-2xl border p-3.5 transition-all cursor-pointer focus:outline-none ${card.tone} ${
                isActive ? card.activeRing : "shadow-2xs hover:shadow-xs"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold leading-tight opacity-90">
                  {card.label}
                </span>
                <span
                  className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${card.iconTone}`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </span>
              </div>
              <div className="text-2xl font-black tabular-nums mt-2 leading-none">
                {card.value}
              </div>
              <div className="text-[10px] font-semibold opacity-70 mt-1.5 truncate">
                {card.hint}
              </div>
            </button>
          );
        })}
      </div>

      {/* Filtre ve Arama Çubuğu */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {filterTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                  isActive
                    ? "bg-blue-600 text-white border-blue-600 shadow-xs"
                    : "bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 w-full xl:w-auto shrink-0">
          <div className="relative flex-1 xl:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Dosya no, konu veya DTN ara..."
              className="w-full h-9 pl-9 pr-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500 transition-colors"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                aria-label="Aramayı temizle"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {!loading && (
            <span className="hidden sm:inline-flex items-center px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
              {filteredItems.length} dosya
            </span>
          )}
        </div>
      </div>

      {/* Toplu Seçim Çubuğu */}
      {selectedIds.length > 0 && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/80 dark:bg-blue-950/30 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 font-semibold text-blue-900 dark:text-blue-200">
            <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 rounded-full bg-blue-600 text-white text-[10px] font-black tabular-nums">
              {selectedIds.length}
            </span>
            <span>dosya seçildi</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={clearSelection}
              className="px-2.5 py-1 rounded-lg border border-blue-200 dark:border-blue-700 bg-white dark:bg-slate-900 text-blue-700 dark:text-blue-300 hover:bg-blue-100/60 dark:hover:bg-blue-900/40 text-[11px] font-bold cursor-pointer transition-colors"
            >
              Seçimi Temizle
            </button>
            <button
              type="button"
              onClick={() => void handleBulkCloseAndLock()}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer transition-colors"
            >
              <Lock className="w-3 h-3" />
              <span>Toplu Kapat &amp; Kilitle</span>
            </button>
          </div>
        </div>
      )}

      {/* Dosya Listesi */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
        {loading ? (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            <div className="px-4 py-3 bg-slate-50/70 dark:bg-slate-950/40 text-[11px] font-bold text-slate-400">
              Dosyalar yükleniyor...
            </div>
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center gap-4 px-4 py-4 animate-pulse"
              >
                <div className="w-4 h-4 rounded bg-slate-200 dark:bg-slate-800 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-28 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-3.5 w-64 max-w-full rounded bg-slate-100 dark:bg-slate-800/70" />
                </div>
                <div className="h-3 w-20 rounded bg-slate-100 dark:bg-slate-800 hidden md:block" />
                <div className="h-6 w-28 rounded-full bg-slate-100 dark:bg-slate-800 hidden sm:block" />
                <div className="h-7 w-24 rounded-lg bg-slate-200 dark:bg-slate-800" />
              </div>
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="px-6 py-14 flex flex-col items-center justify-center text-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center">
              <Inbox className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                Seçili filtreye uygun dosya bulunmuyor
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
                {hasActiveFilter
                  ? "Arama kriterini veya seçili filtreyi temizleyerek tüm dosyaları görüntüleyebilirsiniz."
                  : "Henüz kapatma ve EKAP takibine alınmış dosya kaydı bulunmuyor."}
              </p>
            </div>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab("all");
                  setSearchTerm("");
                }}
                className="mt-1 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>Filtreleri Temizle</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                  <th className="py-3 px-3.5 w-10">
                    <input
                      ref={selectAllRef}
                      type="checkbox"
                      checked={allSelectedInView}
                      disabled={selectableIds.length === 0}
                      onChange={() => toggleSelectAll(selectableIds)}
                      aria-label="Açık dosyaların tümünü seç"
                      className="rounded border-slate-300 dark:border-slate-600 cursor-pointer disabled:opacity-40"
                    />
                  </th>
                  <th className="py-3 px-3">Dosya</th>
                  <th className="py-3 px-3">Tarih</th>
                  <th className="py-3 px-3 text-right">Yaklaşık Maliyet</th>
                  <th className="py-3 px-3">Eksikler / Durum</th>
                  <th className="py-3 px-3">Belge / Yazdırma</th>
                  <th className="py-3 px-3">EKAP</th>
                  <th className="py-3 px-3.5 text-right">İşlemler</th>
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
                      className={`transition-colors ${
                        isSelected
                          ? "bg-blue-50/60 dark:bg-blue-950/25"
                          : item.isPriorPeriod &&
                              !item.isClosed &&
                              !item.isLocked
                            ? "bg-rose-50/25 dark:bg-rose-950/10 hover:bg-rose-50/50 dark:hover:bg-rose-950/20"
                            : "hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                      }`}
                    >
                      <td className="py-3 px-3.5">
                        <input
                          type="checkbox"
                          disabled={item.isLocked}
                          checked={isSelected}
                          onChange={() => toggleSelect(item.id)}
                          aria-label={`${item.teminNo} dosyasını seç`}
                          className="rounded border-slate-300 dark:border-slate-600 cursor-pointer disabled:opacity-40"
                        />
                      </td>
                      <td className="py-3 px-3 min-w-[220px]">
                        <div className="flex items-center flex-wrap gap-1.5">
                          <span className="font-mono font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                            {item.teminNo}
                          </span>
                          {item.isPriorPeriod &&
                            !item.isClosed &&
                            !item.isLocked && (
                              <span className="px-1.5 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200/70 dark:border-rose-800/60 text-[10px] font-bold">
                                Önceki Dönem
                              </span>
                            )}
                          {item.isLocked && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-700/80 text-slate-700 dark:text-slate-200 text-[10px] font-bold">
                              <Lock className="w-2.5 h-2.5" />
                              Kilitli
                            </span>
                          )}
                        </div>
                        <div
                          className="font-semibold text-slate-900 dark:text-white truncate max-w-xs mt-0.5"
                          title={item.subject}
                        >
                          {item.subject}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                        {item.periodDisplay}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-800 dark:text-slate-100 whitespace-nowrap tabular-nums">
                        {item.amount > 0 ? formatTRY(item.amount) : "—"}
                      </td>
                      <td className="py-3 px-3">
                        {item.isLocked ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 text-[11px] font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Kapatıldı &amp; Kilitli
                          </span>
                        ) : item.missingItems.length > 0 ? (
                          <div className="flex flex-wrap gap-1 max-w-xs">
                            {item.missingItems.map((m) => (
                              <span
                                key={m}
                                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/60 text-[10px] font-semibold"
                              >
                                <AlertTriangle className="w-2.5 h-2.5 shrink-0" />
                                {m}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/60 text-[11px] font-semibold">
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
                              <span className="px-1.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[10px] font-semibold tabular-nums">
                                {pInfo.readyCount} hazır
                              </span>
                            )}
                            {pInfo.queuedCount > 0 && (
                              <span className="px-1.5 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[10px] font-semibold tabular-nums">
                                {pInfo.queuedCount} kuyrukta
                              </span>
                            )}
                          </div>
                          {pInfo.lastPrintedAt && (
                            <div className="text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-0.5 tabular-nums">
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
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold font-mono tabular-nums">
                            <ShieldCheck className="w-3 h-3 shrink-0" />
                            {item.ekapNo}
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={item.isLocked}
                            onClick={() => openEkapEditor(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[10px] font-bold cursor-pointer transition-colors disabled:opacity-40"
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
                      <td className="py-3 px-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleOpenDossier(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold cursor-pointer transition-colors"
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
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-50"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <LockOpen className="w-3 h-3" />
                              )}
                              <span>Kilidi Aç</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleCloseAndLock(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-50"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Lock className="w-3 h-3" />
                              )}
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-[2px] p-4"
          onClick={closeEkapEditor}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ekap-modal-title"
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
              <div className="flex items-start gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="ekap-modal-title"
                    className="text-sm font-black text-slate-900 dark:text-white"
                  >
                    EKAP Bilgisi — {ekapEditing.teminNo}
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {ekapEditing.subject}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeEkapEditor}
                aria-label="Modalı kapat"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 dark:hover:text-slate-200 dark:hover:bg-slate-800 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  EKAP Doğrudan Temin Numarası (DTN)
                </label>
                <input
                  type="text"
                  autoFocus
                  value={ekapNoInput}
                  onChange={(e) => setEkapNoInput(e.target.value)}
                  placeholder="Örn: 2026/123456"
                  className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono outline-none focus:ring-2 focus:ring-indigo-500/50 focus:border-indigo-500 transition-colors"
                />
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 cursor-pointer hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors">
                <input
                  type="checkbox"
                  checked={ekapSentInput}
                  onChange={(e) => setEkapSentInput(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 dark:border-slate-600"
                />
                <div className="space-y-0.5">
                  <span className="block text-xs font-bold text-slate-800 dark:text-slate-200">
                    EKAP sonuç / kayıt bildirimi tamamlandı
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    İşaretlendiğinde dosya EKAP bekleyenler listesinden düşer.
                  </span>
                </div>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30">
              <button
                type="button"
                onClick={closeEkapEditor}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer transition-colors"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={busyId === ekapEditing.id}
                onClick={() => void saveEkapInfo()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer transition-colors disabled:opacity-50"
              >
                {busyId === ekapEditing.id && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>Kaydet</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
