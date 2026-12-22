import React from "react";
import { useNavigate } from "@tanstack/react-router";
import { ExternalLink, FileCheck2, ShieldCheck, Trophy } from "lucide-react";
import { APP_ROUTES } from "../../../../../../constants/routeConstants";
import { cn } from "../../../../../../utils/cn";
import { WinnerDocumentsMenu } from "../../components/WinnerDocumentsMenu";
import { FirmaStats, IslemlerData } from "./types";

interface Props {
  kazananFirmaId?: number | null;
  kazananFirmaUnvan: string;
  firmaStats: FirmaStats;
  islemlerData: IslemlerData;
  formatCurrency: (val: number | null) => string;
  onToggleSozlesme?: () => void;
  onPrintResultApproval: () => void;
  onPrintAcceptanceLetter: () => void;
  onPrintOrderForm: () => void;
  onPrintButceSorgusu?: () => void;
  onPrintContractInvitation: () => void;
  onPrintContract: () => void;
  onPrintContractAlternative: () => void;
  onPrintContractLong: () => void;
}

export const SiparisKazananFirmaCard: React.FC<Props> = ({
  kazananFirmaId,
  kazananFirmaUnvan,
  firmaStats,
  islemlerData,
  formatCurrency,
  onPrintResultApproval,
  onPrintAcceptanceLetter,
  onPrintOrderForm,
  onPrintButceSorgusu,
  onPrintContractInvitation,
  onPrintContract,
  onPrintContractAlternative,
  onPrintContractLong,
}) => {
  const navigate = useNavigate();

  const handleOpenFirmaDetay = (): void => {
    if (!kazananFirmaId) return;
    void navigate({
      to: APP_ROUTES.FIRMALAR,
      search: {
        firmaId: kazananFirmaId,
        firmaAdi: kazananFirmaUnvan || undefined,
      },
    });
  };
  const tasarrufOrani = firmaStats.yaklasikMaliyet && firmaStats.teklifToplami
    ? ((firmaStats.yaklasikMaliyet - firmaStats.teklifToplami) /
      firmaStats.yaklasikMaliyet) * 100
    : null;

  return (
    <div className="bg-gradient-to-br from-emerald-50 via-white to-teal-50/30 dark:from-emerald-950/20 dark:via-slate-900 dark:to-teal-950/10 border border-emerald-200 dark:border-emerald-800/50 rounded-2xl p-4 shadow-xs">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Sol: Firma adı + VKN + Yasaklılık */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/40 flex items-center justify-center shrink-0 border border-emerald-300/40 dark:border-emerald-700/40 shadow-2xs">
            <Trophy className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-500 uppercase tracking-wider">
                Kazanan / Yüklenici Firma
              </span>
              {firmaStats.isResenWinner && (
                <span
                  className="px-1.5 py-0.5 rounded text-[8.5px] font-extrabold uppercase tracking-wider flex items-center gap-1 bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                  title="Kazanan firma teklifler veya ıslak belge snapshot kayıtlarına göre re'sen (otomatik) belirlendi."
                >
                  ⚡ Re'sen Belirlendi {firmaStats.resenReason === "LOWEST_BID"
                    ? "(En Düşük Teklif)"
                    : firmaStats.resenReason === "SINGLE_FIRM"
                    ? "(Tek İstekli)"
                    : "(Belge Korumalı)"}
                </span>
              )}
              {firmaStats.yasaklilikDurumu && (
                <span
                  className={cn(
                    "px-1.5 py-0.5 rounded text-[8.5px] font-extrabold uppercase tracking-wider flex items-center gap-1",
                    firmaStats.yasaklilikDurumu === "Temiz" &&
                      "bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/50",
                    firmaStats.yasaklilikDurumu === "Yasaklı" &&
                      "bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-800/50",
                    firmaStats.yasaklilikDurumu === "Sorgulanmadı" &&
                      "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700",
                  )}
                >
                  <ShieldCheck className="w-2.5 h-2.5" />
                  {firmaStats.yasaklilikDurumu}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 min-w-0 flex-wrap">
              {kazananFirmaId
                ? (
                  <button
                    type="button"
                    onClick={handleOpenFirmaDetay}
                    className="text-sm font-extrabold text-slate-800 dark:text-slate-100 hover:text-emerald-700 dark:hover:text-emerald-400 hover:underline truncate text-left cursor-pointer transition-colors"
                    title="Firma detay sayfasını aç"
                  >
                    {kazananFirmaUnvan || "Seçili Firma"}
                  </button>
                )
                : (
                  <span className="text-sm font-extrabold text-slate-800 dark:text-slate-100 truncate">
                    {kazananFirmaUnvan || "Seçili Firma"}
                  </span>
                )}
              {kazananFirmaId && (
                <button
                  type="button"
                  onClick={handleOpenFirmaDetay}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-900/40 hover:bg-emerald-200/80 dark:hover:bg-emerald-800/60 border border-emerald-200 dark:border-emerald-800/60 cursor-pointer transition-colors shrink-0"
                  title="Firma detaylarını görüntüle"
                >
                  <span>Firma Detayı</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </button>
              )}
            </div>
            {firmaStats.vergiNo && (
              <span className="text-[10px] text-slate-400 font-mono">
                VKN: {firmaStats.vergiNo}
              </span>
            )}
          </div>
        </div>

        {/* Orta: Kompakt Metrikler */}
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          <div className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-850 border border-emerald-100 dark:border-emerald-900/40 flex flex-col shadow-2xs">
            <span className="text-[9px] font-bold text-slate-400 uppercase">
              Teklif Tutarı
            </span>
            <span className="text-xs font-black text-emerald-700 dark:text-emerald-300">
              {formatCurrency(firmaStats.teklifToplami)}
            </span>
          </div>

          <div className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-850 border border-blue-100 dark:border-blue-900/40 flex flex-col shadow-2xs">
            <span className="text-[9px] font-bold text-slate-400 uppercase">
              Yaklaşık Maliyet
            </span>
            <span className="text-xs font-black text-slate-700 dark:text-slate-200">
              {formatCurrency(firmaStats.yaklasikMaliyet)}
            </span>
          </div>

          <div className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-850 border border-violet-100 dark:border-violet-900/40 flex flex-col shadow-2xs">
            <span className="text-[9px] font-bold text-slate-400 uppercase">
              Tasarruf
            </span>
            <span
              className={cn(
                "text-xs font-black",
                tasarrufOrani !== null && tasarrufOrani >= 0
                  ? "text-emerald-600 dark:text-emerald-400"
                  : "text-red-600 dark:text-red-400",
              )}
            >
              {tasarrufOrani !== null ? `%${tasarrufOrani.toFixed(1)}` : "—"}
            </span>
          </div>

          <div className="px-3 py-1.5 rounded-xl bg-white/80 dark:bg-slate-850 border border-amber-100 dark:border-amber-900/40 flex flex-col shadow-2xs">
            <span className="text-[9px] font-bold text-slate-400 uppercase">
              Teslim Süresi
            </span>
            <span className="text-xs font-black text-amber-600 dark:text-amber-400">
              {islemlerData.teslimGunu} Gün
            </span>
          </div>
        </div>

        {/* Sağ: Sipariş Formu Kısayolu + Yetkili Belge Menüsü */}
        <div className="flex items-center gap-2 relative shrink-0 flex-wrap">
          <button
            type="button"
            onClick={onPrintOrderForm}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs hover:shadow cursor-pointer active:scale-95 transition-all"
            title="Kabul Edilen Teklif Mektubu / Sipariş Formunu aç ve yazdır"
          >
            <FileCheck2 className="w-3.5 h-3.5" />
            <span>Sipariş Formu</span>
          </button>
          <WinnerDocumentsMenu
            sozlesmeYapilacakMi={Boolean(
              islemlerData.sozlesmeYapilacakMi ||
                firmaStats.sozlesmeYapilacakMi,
            )}
            onPrintResultApproval={onPrintResultApproval}
            onPrintAcceptanceLetter={onPrintAcceptanceLetter}
            onPrintOrderForm={onPrintOrderForm}
            onPrintButceSorgusu={onPrintButceSorgusu}
            onPrintContractInvitation={onPrintContractInvitation}
            onPrintContract={onPrintContract}
            onPrintContractAlternative={onPrintContractAlternative}
            onPrintContractLong={onPrintContractLong}
            onEkapBlacklistQuery={() => {
              window.electron?.ipcRenderer.send("window:open-external", {
                url: "https://ekapv2.kik.gov.tr/sorgulamalar/yasak-sorgulama",
                title: "EKAP Kamu İhale Yasaklı Sorgulama",
              });
            }}
            onEdevletBlacklistQuery={() => {
              window.electron?.ipcRenderer.send("window:open-external", {
                url: "https://www.turkiye.gov.tr/kik-yasakli-sorgula",
                title: "e-Devlet KİK Yasaklılık Sorgulama",
              });
            }}
          />
        </div>
      </div>
    </div>
  );
};
