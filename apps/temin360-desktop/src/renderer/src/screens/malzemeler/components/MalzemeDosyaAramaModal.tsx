import React, { useEffect, useMemo, useState } from "react";
import { formatMoney } from "@renderer/utils/formatters";
import {
  Calendar,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Layers,
  PackageSearch,
  Search,
  Trophy,
  X,
} from "lucide-react";
import { Modal } from "../../../components/ui/Modal";
import { Button } from "../../../components/ui/Button";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useWorkspaceStore } from "../../../store/workspaceStore";
import { APP_ROUTES } from "../../../constants/routeConstants";
import { cn } from "../../../utils/cn";
import type { DossierCompanionItem } from "./MalzemeDosyalariPopover";

interface GlobalSearchResultRow {
  dosya_id: number;
  temin_no?: string | null;
  dosya_konu?: string | null;
  harcama_birimi?: string | null;
  temin_tarihi?: string | null;
  dosya_acilis_tarihi?: string | null;
  tur?: string | null;
  status?: string | null;
  temin_kalem_id: number;
  kalem_adi: string;
  miktar?: number | null;
  birim?: string | null;
  tasinir_kodu?: string | null;
  poz_no?: string | null;
  aciklama?: string | null;
  kazanan_firma_unvan?: string | null;
  birim_fiyat?: number | null;
}

export interface MalzemeDosyaAramaModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialQuery?: string;
}

export function MalzemeDosyaAramaModal({
  isOpen,
  onClose,
  initialQuery = "",
}: MalzemeDosyaAramaModalProps): React.JSX.Element {
  const [searchTerm, setSearchTerm] = useState(initialQuery);
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (isOpen) {
      setSearchTerm(initialQuery || "");
    }
  }, [isOpen, initialQuery]);
  const { setActiveDosyaId } = useWorkspaceStore();
  const navigate = useNavigate();

  // Doğrudan Temin Dosyalarındaki Kalemleri Gerçek Zamanlı Ara
  const { data: results = [], isLoading } = useQuery<GlobalSearchResultRow[]>({
    queryKey: ["malzeme_dosya_global_search", searchTerm],
    queryFn: async () => {
      const q = searchTerm.trim();
      if (!window.electron || q.length < 2) return [];

      const res = await window.electron.ipcRenderer.invoke(
        "db:query",
        `SELECT 
           d.id as dosya_id,
           d.temin_no,
           d.konu as dosya_konu,
           COALESCE(NULLIF(d.harcama_birimi, ''), NULLIF(b.ad, ''), 'Harcama Birimi') as harcama_birimi,
           d.temin_tarihi,
           d.dosya_acilis_tarihi,
           d.tur,
           d.status,
           tk.id as temin_kalem_id,
           tk.kalem_adi,
           tk.miktar,
           tk.birim,
           tk.tasinir_kodu,
           tk.poz_no,
           tk.aciklama,
           COALESCE(NULLIF(f.unvan, ''), NULLIF(df.unvan, '')) as kazanan_firma_unvan,
           (
             SELECT tkt.birim_fiyat 
             FROM DATA_TeminKalemTeklif tkt
             WHERE tkt.temin_kalem_id = tk.id AND tkt.birim_fiyat > 0
             ORDER BY tkt.birim_fiyat ASC
             LIMIT 1
           ) as birim_fiyat
         FROM DATA_TeminKalem tk
         INNER JOIN DATA_TeminDosyasi d ON (tk.temin_dosya_id = d.id OR tk.dosya_id = d.id)
         LEFT JOIN TANIM_Birim b ON d.birim_id = b.id
         LEFT JOIN TANIM_Firma f ON d.firma_id = f.id
         LEFT JOIN DATA_TeminFirma df ON (df.temin_dosya_id = d.id AND (df.firma_id = d.firma_id OR df.id = d.firma_id))
         WHERE (
           LOWER(tk.kalem_adi) LIKE LOWER(?)
           OR (tk.tasinir_kodu IS NOT NULL AND tk.tasinir_kodu LIKE ?)
           OR (tk.poz_no IS NOT NULL AND tk.poz_no LIKE ?)
           OR (tk.aciklama IS NOT NULL AND LOWER(tk.aciklama) LIKE LOWER(?))
           OR (LOWER(d.konu) LIKE LOWER(?))
         )
         ORDER BY COALESCE(d.temin_tarihi, d.dosya_acilis_tarihi, d.created_at) DESC
         LIMIT 60`,
        [`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`],
      );

      return res?.success && Array.isArray(res.data) ? res.data : [];
    },
    enabled: isOpen && searchTerm.trim().length >= 2,
    staleTime: 10000,
  });

  const uniqueDosyaIds = useMemo(() => {
    const set = new Set<number>();
    for (const r of results) {
      if (r.dosya_id) set.add(r.dosya_id);
    }
    return Array.from(set);
  }, [results]);

  const dosyaIdsKey = uniqueDosyaIds.join(",");

  // Eşleşen dosyaların tüm kalemlerini (birlikte alınan kalemler) tek sorguda çek
  const { data: allDossierItems = [] } = useQuery<DossierCompanionItem[]>({
    queryKey: ["malzeme_dosya_global_search_companions", dosyaIdsKey],
    queryFn: async () => {
      if (!window.electron || uniqueDosyaIds.length === 0) return [];
      const placeholders = uniqueDosyaIds.map(() => "?").join(", ");
      const res = await window.electron.ipcRenderer.invoke(
        "db:query",
        `SELECT
           COALESCE(tk.temin_dosya_id, tk.dosya_id) as dosya_id,
           tk.id as temin_kalem_id,
           tk.kalem_adi,
           tk.aciklama,
           tk.miktar,
           tk.birim,
           tk.tasinir_kodu,
           tk.poz_no,
           tk.tipi,
           (
             SELECT tkt.birim_fiyat
             FROM DATA_TeminKalemTeklif tkt
             WHERE tkt.temin_kalem_id = tk.id AND tkt.birim_fiyat > 0
             ORDER BY tkt.birim_fiyat ASC
             LIMIT 1
           ) as birim_fiyat
         FROM DATA_TeminKalem tk
         WHERE COALESCE(tk.temin_dosya_id, tk.dosya_id) IN (${placeholders})
         ORDER BY COALESCE(tk.sira_no, tk.id) ASC`,
        uniqueDosyaIds,
      );
      return res?.success && Array.isArray(res.data) ? res.data : [];
    },
    enabled: isOpen && uniqueDosyaIds.length > 0,
    staleTime: 15000,
  });

  const dosyaKalemMap = useMemo(() => {
    const map = new Map<number, DossierCompanionItem[]>();
    for (const item of allDossierItems) {
      const list = map.get(item.dosya_id) || [];
      list.push(item);
      map.set(item.dosya_id, list);
    }
    return map;
  }, [allDossierItems]);

  const handleOpenDosya = (dosyaId: number): void => {
    onClose();
    setActiveDosyaId(dosyaId);
    navigate({ to: APP_ROUTES.DOSYA_DETAY });
  };

  const toggleExpand = (rowKey: string): void => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(rowKey)) next.delete(rowKey);
      else next.add(rowKey);
      return next;
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Doğrudan Temin Dosyalarında Malzeme / Kalem Arama"
      description="Herhangi bir malzeme adını, taşınır veya poz kodunu yazarak hangi dosyalarda, hangi kalemlerle birlikte ve kaç fiyata alındığını inceleyin."
      className="max-w-4xl w-full"
    >
      <div className="space-y-4">
        {/* Arama Girişi */}
        <div className="relative">
          <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            autoFocus
            placeholder="Malzeme adı, taşınır kodu, poz no veya dosya konusu yazın (en az 2 karakter)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-11 pr-10 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 font-medium"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Sonuç Özeti */}
        <div className="flex items-center justify-between text-xs text-slate-500 px-1">
          <span>
            {searchTerm.trim().length < 2
              ? "Aramaya başlamak için en az 2 karakter girin."
              : isLoading
              ? "Dosyalar taranıyor..."
              : `${results.length} dosya kalemi eşleşti`}
          </span>
          {results.length > 0 && (
            <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
              Birlikte alınan kalemleri görmek için satır detayını genişletin
            </span>
          )}
        </div>

        {/* Sonuç Listesi */}
        <div className="max-h-[500px] overflow-y-auto custom-scrollbar space-y-2.5 pr-1">
          {isLoading
            ? (
              <div className="py-16 text-center text-xs text-slate-400 flex flex-col items-center justify-center gap-2">
                <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                <span>Doğrudan temin veritabanı taranıyor...</span>
              </div>
            )
            : searchTerm.trim().length >= 2 && results.length === 0
            ? (
              <div className="py-12 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30">
                <PackageSearch className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  Hiçbir doğrudan temin dosyasında eşleşme bulunamadı
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Farklı bir anahtar kelime veya taşınır kodu deneyebilirsiniz.
                </p>
              </div>
            )
            : (
              results.map((r) => {
                const rowKey = `${r.dosya_id}_${r.temin_kalem_id}`;
                const dossierItems = dosyaKalemMap.get(r.dosya_id) || [];
                const companionCount = Math.max(0, dossierItems.length - 1);
                const isExpanded = expandedKeys.has(rowKey);

                return (
                  <div
                    key={rowKey}
                    className="p-3.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl hover:border-blue-300 dark:hover:border-blue-700 transition-all space-y-2.5"
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div
                        className="flex-1 min-w-0 cursor-pointer"
                        onClick={() => toggleExpand(rowKey)}
                      >
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="font-mono font-bold text-[10px] px-2 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                            {r.temin_no || `DT-${r.dosya_id}`}
                          </span>
                          {r.tur && (
                            <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-800">
                              {r.tur}
                            </span>
                          )}
                          <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold truncate max-w-[200px]">
                            {r.harcama_birimi}
                          </span>
                          {r.temin_tarihi && (
                            <span className="text-[11px] text-slate-400 flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-slate-400" />
                              <span>{r.temin_tarihi}</span>
                            </span>
                          )}
                        </div>

                        {/* Kalem Adı & Dosya Konusu */}
                        <div className="flex items-baseline gap-2 flex-wrap">
                          <h4 className="text-sm font-bold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors">
                            {r.kalem_adi}
                          </h4>
                          {r.tasinir_kodu && (
                            <span className="text-[10px] font-mono text-emerald-600 dark:text-emerald-400 font-semibold">
                              T: {r.tasinir_kodu}
                            </span>
                          )}
                          {r.poz_no && (
                            <span className="text-[10px] font-mono text-amber-600 dark:text-amber-400 font-semibold">
                              Poz: {r.poz_no}
                            </span>
                          )}
                        </div>

                        <p
                          className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5"
                          title={r.dosya_konu || undefined}
                        >
                          Dosya: {r.dosya_konu}
                        </p>
                      </div>

                      {/* Fiyat & Miktar Bilgisi ve Aksiyonlar */}
                      <div className="flex items-center gap-3 shrink-0 justify-between md:justify-end border-t md:border-t-0 pt-2 md:pt-0 border-slate-100 dark:border-slate-800">
                        <div className="text-right">
                          <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                            {r.miktar} {r.birim || "Adet"}
                          </div>
                          <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                            {r.birim_fiyat
                              ? `₺${formatMoney(r.birim_fiyat)} / birim`
                              : "Fiyat Belirlenmedi"}
                          </div>
                          {r.kazanan_firma_unvan && (
                            <div className="text-[10px] text-amber-700 dark:text-amber-400 flex items-center gap-1 justify-end max-w-[160px] truncate">
                              <Trophy className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">
                                {r.kazanan_firma_unvan}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => toggleExpand(rowKey)}
                            className="gap-1 border-indigo-200 dark:border-indigo-800 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 font-bold text-xs cursor-pointer"
                            title="Bu dosyada birlikte alınan tüm kalemleri göster"
                          >
                            <Layers className="w-3.5 h-3.5" />
                            <span>
                              {companionCount > 0
                                ? `+${companionCount} Kalem`
                                : "Detay"}
                            </span>
                            {isExpanded
                              ? <ChevronUp className="w-3.5 h-3.5" />
                              : <ChevronDown className="w-3.5 h-3.5" />}
                          </Button>

                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleOpenDosya(r.dosya_id)}
                            className="gap-1 border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 font-bold text-xs cursor-pointer"
                          >
                            <span>Aç</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>

                    {/* Açılır Birlikte Alınan Kalemler Detayı */}
                    {isExpanded && (
                      <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                        <div className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5" />
                          <span>
                            Bu Dosyadaki Tüm Kalemler ({dossierItems.length}
                            {" "}
                            kalem
                            {companionCount > 0
                              ? ` · ${companionCount} birlikte alınan`
                              : ""})
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {dossierItems.map((cItem, idx) => {
                            const isMatched =
                              cItem.temin_kalem_id === r.temin_kalem_id;
                            return (
                              <div
                                key={`${rowKey}_c_${cItem.temin_kalem_id}_${idx}`}
                                className={cn(
                                  "px-2.5 py-1.5 rounded-lg border text-xs flex items-start justify-between gap-2",
                                  isMatched
                                    ? "bg-blue-50/80 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800"
                                    : "bg-slate-50/80 dark:bg-slate-950/40 border-slate-200/70 dark:border-slate-800",
                                )}
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-[10px] font-mono text-slate-400 font-bold">
                                      {idx + 1}.
                                    </span>
                                    <span
                                      className={cn(
                                        "font-bold truncate",
                                        isMatched
                                          ? "text-blue-700 dark:text-blue-300"
                                          : "text-slate-700 dark:text-slate-200",
                                      )}
                                      title={cItem.kalem_adi}
                                    >
                                      {cItem.kalem_adi}
                                    </span>
                                    {isMatched && (
                                      <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-blue-600 text-white">
                                        Eşleşen
                                      </span>
                                    )}
                                  </div>
                                  {cItem.aciklama && (
                                    <div className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 pl-4">
                                      {cItem.aciklama}
                                    </div>
                                  )}
                                </div>
                                <div className="text-right shrink-0">
                                  <div className="text-[10px] font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                                    {cItem.miktar} {cItem.birim || "Adet"}
                                  </div>
                                  {Number(cItem.birim_fiyat) > 0 && (
                                    <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                                      ₺{formatMoney(cItem.birim_fiyat)}
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
        </div>
      </div>
    </Modal>
  );
}
