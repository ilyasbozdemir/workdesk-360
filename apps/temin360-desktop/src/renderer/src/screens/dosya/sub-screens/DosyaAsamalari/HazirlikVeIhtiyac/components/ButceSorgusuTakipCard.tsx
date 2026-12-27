import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { CheckCircle2, Clock, Coins, ExternalLink, ReceiptText, Save } from "lucide-react";
import { APP_ROUTES } from "@renderer/constants/routeConstants";
import { useButceKodHooks } from "@renderer/screens/butcekod/index.hooks";
import { dialogs } from "@renderer/components/ui/alertDialogContext";

interface ButceSorgusuTakipCardProps {
  activeDosyaId?: number | null;
  defaultButceYili?: number | string | null;
  onOpenButceSorgusu?: () => void;
}

interface ButceFormState {
  butceYili: string;
  butceTertibi: string;
  kullanilabilirOdenek: string;
}

export function ButceSorgusuTakipCard({
  activeDosyaId,
  defaultButceYili,
  onOpenButceSorgusu,
}: ButceSorgusuTakipCardProps): React.JSX.Element | null {
  const navigate = useNavigate();
  const fallbackYear = defaultButceYili
    ? String(defaultButceYili)
    : String(new Date().getFullYear());

  const [form, setForm] = useState<ButceFormState>({
    butceYili: fallbackYear,
    butceTertibi: "",
    kullanilabilirOdenek: "",
  });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const { butceKodList } = useButceKodHooks();
  const activeButceKodlari = useMemo(
    () => butceKodList.filter((item) => item.aktif_mi !== 0),
    [butceKodList],
  );

  useEffect(() => {
    if (!activeDosyaId) return;

    let active = true;
    setLoading(true);
    setSavedAt(null);

    window.electron.ipcRenderer
      .invoke(
        "db:query",
        "SELECT butce_yili, butce_tertibi, kullanilabilir_odenek FROM DATA_TeminDosyasi WHERE id = ?",
        [activeDosyaId],
      )
      .then((res: { success?: boolean; data?: Array<Record<string, unknown>> }) => {
        if (!active || !res?.success || !res.data?.[0]) return;
        const row = res.data[0];
        setForm({
          butceYili: row.butce_yili != null && String(row.butce_yili).trim() !== ""
            ? String(row.butce_yili)
            : fallbackYear,
          butceTertibi: row.butce_tertibi ? String(row.butce_tertibi) : "",
          kullanilabilirOdenek: row.kullanilabilir_odenek
            ? String(row.kullanilabilir_odenek)
            : "",
        });
      })
      .catch((err: unknown) => {
        console.error("Bütçe bilgileri yüklenemedi:", err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeDosyaId, fallbackYear]);

  if (!activeDosyaId) return null;

  const isAnswered =
    form.butceTertibi.trim() !== "" || form.kullanilabilirOdenek.trim() !== "";

  const handleSave = async (): Promise<void> => {
    setSaving(true);
    try {
      const yilNum = Number.parseInt(form.butceYili.trim(), 10);
      await window.electron.ipcRenderer.invoke(
        "db:run",
        `UPDATE DATA_TeminDosyasi
         SET butce_yili = ?,
             butce_tertibi = ?,
             kullanilabilir_odenek = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          Number.isFinite(yilNum) ? yilNum : null,
          form.butceTertibi.trim() || null,
          form.kullanilabilirOdenek.trim() || null,
          activeDosyaId,
        ],
      );
      setSavedAt(Date.now());
    } catch (err) {
      console.error("Bütçe bilgileri kaydedilemedi:", err);
      await dialogs.alert({
        message: "Bütçe bilgileri kaydedilirken bir hata oluştu.",
        variant: "danger",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mt-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
            <Coins className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                Bütçe &amp; Ödenek
              </h3>
              {isAnswered ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  <CheckCircle2 className="w-3 h-3" />
                  Kayıtlı
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                  <Clock className="w-3 h-3" />
                  Mali Hizmetler cevabı bekleniyor
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              İlk çıkışta boş kalır; Mali Hizmetler / Muhasebe cevabı geldiğinde tertip ve kullanılabilir ödenek buraya girilir.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => navigate({ to: APP_ROUTES.BUTCE_KOD })}
            className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Bütçe Kodları Listesi
          </button>

          {onOpenButceSorgusu && (
            <button
              type="button"
              onClick={onOpenButceSorgusu}
              className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ReceiptText className="w-3.5 h-3.5" />
              Bütçe Sorgusu Önizle
            </button>
          )}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
        <div className="md:col-span-2 flex flex-col gap-1">
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
            Bütçe Yılı
          </label>
          <input
            type="text"
            inputMode="numeric"
            value={form.butceYili}
            onChange={(e) => {
              setSavedAt(null);
              setForm((prev) => ({ ...prev, butceYili: e.target.value }));
            }}
            placeholder={fallbackYear}
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/40 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
        </div>

        <div className="md:col-span-5 flex flex-col gap-1">
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
            Bütçe Tertibi
          </label>
          <input
            type="text"
            list={`butce-kod-list-${activeDosyaId}`}
            value={form.butceTertibi}
            onChange={(e) => {
              setSavedAt(null);
              setForm((prev) => ({ ...prev, butceTertibi: e.target.value }));
            }}
            placeholder="Listeden seçin veya girin (ör. 03.2.1.01)"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/40 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
          <datalist id={`butce-kod-list-${activeDosyaId}`}>
            {activeButceKodlari.map((item) => (
              <option key={item.id ?? item.kod} value={item.kod}>
                {item.hesap_adi}
              </option>
            ))}
          </datalist>
        </div>

        <div className="md:col-span-3 flex flex-col gap-1">
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
            Kullanılabilir Ödenek
          </label>
          <input
            type="text"
            value={form.kullanilabilirOdenek}
            onChange={(e) => {
              setSavedAt(null);
              setForm((prev) => ({ ...prev, kullanilabilirOdenek: e.target.value }));
            }}
            placeholder="Örn: 150.000,00 TL"
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/40 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
        </div>

        <div className="md:col-span-2 flex flex-col gap-1">
          <button
            type="button"
            onClick={handleSave}
            disabled={loading || saving}
            className="w-full px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            {saving ? "Kaydediliyor..." : "Kaydet"}
          </button>
        </div>
      </div>

      {savedAt && (
        <div className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Bütçe bilgileri kaydedildi.
        </div>
      )}
    </div>
  );
}
