import React from "react";
import {
  ArrowRight,
  Building2,
  Calculator,
  CheckCircle2,
  Mail,
  MapPin,
  Phone,
  Plus,
  ShieldAlert,
  Trophy,
} from "lucide-react";
import { FirmaMektupMenu } from "./FirmaMektupMenu";
import { RowMenu } from "./RowMenu";
import { FirmaTabloProps, MAX_FIRMS, MIN_FIRMS } from "./types";

export function FirmaTablo({
  addedFirms,
  winnerFirmaId,
  onOpenModal,
  onFirmaCikar,
  onFiyatGir,
  onFiyatPiyasaFormu,
  onIdareFiyatArastirmaMektubu,
  onBirimFiyatArastirmasi,
  onBosTeklifCetveli,
  onEkapSorgula,
  onSetWinnerFirma,
}: FirmaTabloProps): React.JSX.Element {
  const slotCount = Math.max(MAX_FIRMS, addedFirms.length);
  const slots = Array.from({ length: slotCount }, (_, idx) => ({
    index: idx,
    firma: addedFirms[idx] ?? null,
  }));
  const isReadyForQuotes = addedFirms.length >= MIN_FIRMS;

  return (
    <div className="p-4 flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {slots.map(({ index, firma }) => {
          if (!firma) {
            const isOptional = index >= MIN_FIRMS;
            return (
              <button
                key={`empty-slot-${index}`}
                type="button"
                onClick={onOpenModal}
                className="group flex min-h-[178px] flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/60 p-5 text-center transition-all hover:border-blue-400 hover:bg-blue-50/40 dark:border-slate-700/80 dark:bg-slate-900/40 dark:hover:border-blue-600/70 dark:hover:bg-blue-950/20 cursor-pointer"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-slate-400 shadow-2xs ring-1 ring-slate-200/80 transition-all group-hover:scale-105 group-hover:bg-blue-600 group-hover:text-white group-hover:ring-blue-600 dark:bg-slate-800 dark:text-slate-500 dark:ring-slate-700">
                  <Plus className="h-5 w-5" />
                </span>
                <div className="space-y-0.5">
                  <span className="block text-xs font-bold text-slate-700 group-hover:text-blue-700 dark:text-slate-200 dark:group-hover:text-blue-300">
                    {index + 1}. İstekli Firma
                  </span>
                  <span className="block text-[11px] text-slate-400 dark:text-slate-500">
                    {isOptional
                      ? "Opsiyonel · Kayıtlı firma seç"
                      : "Gerekli · Kayıtlı firma seç"}
                  </span>
                </div>
              </button>
            );
          }

          const isWinner = winnerFirmaId
            ? winnerFirmaId === firma.id ||
              winnerFirmaId === (firma as { firma_id?: number }).firma_id
            : false;

          const phone = String(firma.telefon ?? "").trim();
          const email = String(firma.eposta ?? firma.email ?? "").trim();
          const vkn = String(firma.vergi_no ?? firma.tckn ?? "").trim();
          const location = [firma.il, firma.ilce]
            .map((v) => String(v ?? "").trim())
            .filter(Boolean)
            .join(" / ");

          return (
            <div
              key={
                firma.temin_firma_id
                  ? `temin-${firma.temin_firma_id}`
                  : `firm-${firma.id}-${index}`
              }
              className={`flex min-h-[178px] flex-col justify-between gap-3 rounded-2xl border p-3.5 transition-all ${
                isWinner
                  ? "border-amber-300/90 bg-gradient-to-br from-amber-50/60 to-white shadow-xs dark:border-amber-700/70 dark:from-amber-950/25 dark:to-slate-900"
                  : "border-slate-200/90 bg-white shadow-2xs hover:border-blue-300/80 hover:shadow-xs dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-800/70"
              }`}
            >
              <div className="flex flex-col gap-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-black ${
                        isWinner
                          ? "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300"
                          : "bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400"
                      }`}
                    >
                      {isWinner ? (
                        <Trophy className="h-3.5 w-3.5" />
                      ) : (
                        index + 1
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-slate-900 dark:text-white">
                        {String(firma.unvan ?? "-")}
                      </p>
                      <p className="font-mono text-[10.5px] text-slate-400 dark:text-slate-500">
                        {vkn ? `VKN: ${vkn}` : "VKN belirtilmedi"}
                      </p>
                    </div>
                  </div>

                  {isWinner && (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-amber-300/70 bg-amber-100 px-2 py-0.5 text-[9.5px] font-extrabold text-amber-800 dark:border-amber-700/60 dark:bg-amber-900/50 dark:text-amber-200">
                      Kazanan
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-1 rounded-xl bg-slate-50/80 px-2.5 py-2 text-[11px] text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
                  {phone ? (
                    <div className="flex items-center gap-2 min-w-0">
                      <Phone className="h-3 w-3 shrink-0 text-slate-400" />
                      <span className="truncate font-mono text-[10.5px]">
                        {phone}
                      </span>
                    </div>
                  ) : null}
                  {email ? (
                    <div className="flex items-center gap-2 min-w-0">
                      <Mail className="h-3 w-3 shrink-0 text-slate-400" />
                      <span className="truncate text-[10.5px]">{email}</span>
                    </div>
                  ) : null}
                  {location ? (
                    <div className="flex items-center gap-2 min-w-0">
                      <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                      <span className="truncate text-[10.5px]">{location}</span>
                    </div>
                  ) : null}
                  {!phone && !email && !location && (
                    <div className="flex items-center gap-2 text-slate-400">
                      <Building2 className="h-3 w-3 shrink-0" />
                      <span className="text-[10.5px]">
                        İletişim bilgisi kayıtlı değil
                      </span>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-slate-100 pt-2.5 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-1">
                  <FirmaMektupMenu
                    firma={firma}
                    onFiyatPiyasaFormu={onFiyatPiyasaFormu}
                    onIdareFiyatArastirmaMektubu={onIdareFiyatArastirmaMektubu}
                    onBirimFiyatArastirmasi={onBirimFiyatArastirmasi}
                    onBosTeklifCetveli={onBosTeklifCetveli}
                  />

                  {onEkapSorgula && (
                    <button
                      type="button"
                      onClick={() => onEkapSorgula(firma)}
                      className="inline-flex items-center gap-1 rounded-lg border border-orange-200/70 bg-orange-50 px-2 py-1 text-[10.5px] font-bold text-orange-700 transition-colors hover:bg-orange-100 dark:border-orange-800/50 dark:bg-orange-950/50 dark:text-orange-300 cursor-pointer"
                      title={`${firma.unvan} için EKAP Yasaklılık Durumunu Sorgula`}
                    >
                      <ShieldAlert className="h-3 w-3 text-orange-500" />
                      <span>EKAP</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  {onFiyatGir && (
                    <button
                      type="button"
                      onClick={onFiyatGir}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200/70 bg-emerald-50 px-2 py-1 text-[10.5px] font-bold text-emerald-700 transition-colors hover:bg-emerald-100 dark:border-emerald-800/50 dark:bg-emerald-950/50 dark:text-emerald-300 cursor-pointer"
                      title="Teklif Fiyatlarını Gir"
                    >
                      <Calculator className="h-3 w-3 text-emerald-500" />
                      <span>Fiyat Gir</span>
                    </button>
                  )}

                  <RowMenu
                    firma={firma}
                    onFirmaCikar={onFirmaCikar}
                    onFiyatGir={onFiyatGir}
                    onFiyatPiyasaFormu={onFiyatPiyasaFormu}
                    onBirimFiyatArastirmasi={onBirimFiyatArastirmasi}
                    onBosTeklifCetveli={onBosTeklifCetveli}
                    onEkapSorgula={onEkapSorgula}
                    onSetWinnerFirma={onSetWinnerFirma}
                    isWinner={isWinner}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {isReadyForQuotes && onFiyatGir && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-2.5 dark:border-emerald-900/60 dark:bg-emerald-950/25">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>
              {addedFirms.length} istekli firma eklendi. Teklifleri girmeye
              hazırsınız.
            </span>
          </div>
          <button
            type="button"
            onClick={onFiyatGir}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-2xs transition-colors hover:bg-emerald-700 cursor-pointer"
          >
            <span>Teklif Girişine Geç</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
