import React, { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Clock, Coins, Plus, ReceiptText, Save } from "lucide-react";
import { parseButceKod, useButceKodHooks } from "@renderer/screens/butcekod/butcekod.hooks";
import { ButceKodModal } from "@renderer/screens/butcekod/components/ButceKodModal";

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

  const { butceKodList, addButceKod } = useButceKodHooks();
  const activeButceKodlari = useMemo(
    () => butceKodList.filter((item) => item.aktif_mi !== 0),
    [butceKodList],
  );

  const [isKodModalOpen, setIsKodModalOpen] = useState(false);
  const [newKod, setNewKod] = useState("");
  const [newHesapKodu, setNewHesapKodu] = useState("");
  const [newHesapAdi, setNewHesapAdi] = useState("");
  const [newButceTuru, setNewButceTuru] = useState("Genel Bütçe");
  const [newAciklama, setNewAciklama] = useState("");
  const [newAktifMi, setNewAktifMi] = useState(1);

  const openNewKodModal = (): void => {
    setNewKod(form.butceTertibi.trim());
    setNewHesapKodu("");
    setNewHesapAdi("");
    setNewButceTuru("Genel Bütçe");
    setNewAciklama("");
    setNewAktifMi(1);
    setIsKodModalOpen(true);
  };

  const handleSaveNewKod = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault();
    if (!newKod.trim() || !newHesapAdi.trim()) return;
    try {
      const parsed = parseButceKod(newKod.trim());
      await addButceKod({
        kod: newKod.trim(),
        duzey_1: parsed.duzey_1,
        duzey_2: parsed.duzey_2,
        duzey_3: parsed.duzey_3,
        duzey_4: parsed.duzey_4,
        duzey: parsed.duzey,
        hesap_kodu: newHesapKodu.trim() || newKod.trim(),
        hesap_adi: newHesapAdi.trim(),
        butce_turu: newButceTuru,
        aciklama: newAciklama.trim(),
        aktif_mi: newAktifMi,
      });
      setForm((prev) => ({ ...prev, butceTertibi: newKod.trim() }));
      setSavedAt(null);
      setIsKodModalOpen(false);
    } catch (err) {
      console.error("Yeni bütçe kodu eklenemedi:", err);
      alert("Yeni bütçe kodu eklenirken bir hata oluştu.");
    }
  };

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
        console.error("Bütçe sorgusu bilgileri yüklenemedi:", err);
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
      console.error("Bütçe sorgusu cevabı kaydedilemedi:", err);
      alert("Bütçe bilgileri kaydedilirken bir hata oluştu.");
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
                Bütçe Sorgusu &amp; Gelen Cevap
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
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              list={`butce-kod-list-${activeDosyaId}`}
              value={form.butceTertibi}
              onChange={(e) => {
                setSavedAt(null);
                setForm((prev) => ({ ...prev, butceTertibi: e.target.value }));
              }}
              placeholder="Listeden seçin veya girin (ör. 03.2.1.01)"
              className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/40 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-amber-500"
            />
            <datalist id={`butce-kod-list-${activeDosyaId}`}>
              {activeButceKodlari.map((item) => (
                <option key={item.id ?? item.kod} value={item.kod}>
                  {item.hesap_adi}
                </option>
              ))}
            </datalist>
            <button
              type="button"
              onClick={openNewKodModal}
              title="Listede olmayan yeni bütçe kodu tanımla"
              className="shrink-0 w-8 h-8 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 text-amber-700 dark:text-amber-300 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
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

      <ButceKodModal
        isOpen={isKodModalOpen}
        onClose={() => setIsKodModalOpen(false)}
        editingItem={null}
        formKod={newKod}
        setFormKod={setNewKod}
        formHesapKodu={newHesapKodu}
        setFormHesapKodu={setNewHesapKodu}
        formHesapAdi={newHesapAdi}
        setFormHesapAdi={setNewHesapAdi}
        formButceTuru={newButceTuru}
        setFormButceTuru={setNewButceTuru}
        formAciklama={newAciklama}
        setFormAciklama={setNewAciklama}
        formAktifMi={newAktifMi}
        setFormAktifMi={setNewAktifMi}
        onSave={handleSaveNewKod}
      />
    </div>
  );
}
