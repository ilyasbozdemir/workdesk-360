import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  AlertTriangle,
  Building2,
  Calculator,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  Hammer,
  Info,
  Plus,
  RefreshCw,
  Scale,
  Trash2,
  Trophy,
} from "lucide-react";
import { APP_ROUTES } from "../../../../constants/routeConstants";
import { cn } from "../../../../utils/cn";
import { AY_ISIMLERI, yiUfeService } from "../../../../services/yiUfeService";
import {
  type FiyatFarkiModu,
  type FiyatFarkiParametreleri,
  HAKEDIS_2024_MEVZUAT,
  type HakedisKalem,
  type KesintiParametreleri,
} from "../../../hakedis/types";
import {
  calculateFiyatFarki,
  calculateKesintilerVeNet,
  calculateMetrajTotals,
} from "../../../hakedis/utils/hakedisCalculators";
import { type DosyaDetayV2Firma, type DosyaDetayV2Kalem } from "../v2/index.types";
import { fmt } from "../merkez/types";

export interface DosyaHakedisKaydi {
  id: string;
  hakedisNo: number;
  hakedisTuru: "ara_hakedis" | "kesin_hakedis";
  tarih: string;
  durum: "taslak" | "onayli" | "odendi";
  firmaId: number | null;
  firmaUnvan: string;
  firmaVergiNo?: string | null;
  aciklama: string;
  kalemler: HakedisKalem[];
  fiyatFarki: FiyatFarkiParametreleri;
  kesintiler: KesintiParametreleri;
  tevkifatAltSinirAktif: boolean;
  damgaTavaniAktif: boolean;
}

export interface DosyaHakedisPanelProps {
  dosyaId?: number | null;
  dosyaNo: string;
  tur: "Mal" | "Hizmet" | "Yapım";
  winnerFirma: DosyaDetayV2Firma | null;
  firmalar: DosyaDetayV2Firma[];
  kalemler: DosyaDetayV2Kalem[];
}

const TEVKIFAT_PRESETS = [
  { id: "yok", label: "Tevkifat Yok (0/10)", pay: 0, payda: 10 },
  { id: "yapim", label: "Yapım İşleri (4/10)", pay: 4, payda: 10 },
  {
    id: "kit_2024",
    label: "KİT Diğer Hizmetler - 2024 (5/10)",
    pay: 5,
    payda: 10,
  },
  { id: "yemek", label: "Yemek Servis Hizmeti (5/10)", pay: 5, payda: 10 },
  {
    id: "temizlik",
    label: "Temizlik / Güvenlik / Bakım (9/10)",
    pay: 9,
    payda: 10,
  },
  {
    id: "danismanlik",
    label: "Etüt / Plan / Danışmanlık (9/10)",
    pay: 9,
    payda: 10,
  },
] as const;

function getStorageKey(dosyaId?: number | null, dosyaNo?: string): string {
  return `temin360:dosya-hakedis:${dosyaId ?? dosyaNo ?? "default"}`;
}

function buildInitialKalemler(kalemler: DosyaDetayV2Kalem[]): HakedisKalem[] {
  if (kalemler.length > 0) {
    return kalemler.map((k, idx) => ({
      id: `hk-${k.id ?? idx}-${Date.now()}`,
      pozNo: `POZ-${String(idx + 1).padStart(2, "0")}`,
      aciklama: k.ad,
      birim: k.birim || "Adet",
      sozlesmeMiktar: k.miktar || 1,
      birimFiyat: k.birimFiyat || 0,
      oncekiMetraj: 0,
      buHakedisMetraj: k.miktar || 0,
    }));
  }
  return [];
}

function getDefaultTevkifat(tur: "Mal" | "Hizmet" | "Yapım"): {
  pay: number;
  payda: number;
} {
  if (tur === "Yapım") return { pay: 4, payda: 10 };
  if (tur === "Hizmet") return { pay: 5, payda: 10 };
  return { pay: 0, payda: 10 };
}

function createNewRecord(params: {
  nextNo: number;
  tur: "Mal" | "Hizmet" | "Yapım";
  firma: DosyaDetayV2Firma | null;
  dosyaKalemler: DosyaDetayV2Kalem[];
  previousRecords: DosyaHakedisKaydi[];
  latestEndeks: number;
}): DosyaHakedisKaydi {
  const tevkifat = getDefaultTevkifat(params.tur);
  const prevKalemMap = new Map<string, number>();

  for (const rec of params.previousRecords) {
    for (const k of rec.kalemler) {
      prevKalemMap.set(
        k.aciklama,
        (prevKalemMap.get(k.aciklama) || 0) + (Number(k.buHakedisMetraj) || 0),
      );
    }
  }

  const baseKalemler = buildInitialKalemler(params.dosyaKalemler).map((k) => {
    const onceki = prevKalemMap.get(k.aciklama) || 0;
    const kalan = Math.max(0, k.sozlesmeMiktar - onceki);
    return {
      ...k,
      oncekiMetraj: onceki,
      buHakedisMetraj: params.previousRecords.length > 0 ? kalan : k.sozlesmeMiktar,
    };
  });

  // Eğer kalem yoksa ve kazanan teklif varsa tek satır götürü bedel olarak başlat
  const initialKalemler: HakedisKalem[] =
    baseKalemler.length > 0
      ? baseKalemler
      : params.firma && params.firma.teklifToplami > 0
      ? [
          {
            id: `hk-goturu-${Date.now()}`,
            pozNo: "GOTURU-01",
            aciklama: `${params.tur} Alımı Sözleşme / Götürü Bedel İşi`,
            birim: "Götürü",
            sozlesmeMiktar: 1,
            birimFiyat: params.firma.teklifToplami,
            oncekiMetraj: 0,
            buHakedisMetraj: params.previousRecords.length > 0 ? 0 : 1,
          },
        ]
      : [];

  return {
    id: `hakedis-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    hakedisNo: params.nextNo,
    hakedisTuru: params.nextNo === 1 ? "ara_hakedis" : "ara_hakedis",
    tarih: new Date().toISOString().slice(0, 10),
    durum: "taslak",
    firmaId: params.firma?.id ?? null,
    firmaUnvan: params.firma?.unvan || "Kazanan Firma Belirlenmedi",
    firmaVergiNo: params.firma?.vergiNo ?? null,
    aciklama: `${params.nextNo}. Hakediş Raporu`,
    kalemler: initialKalemler,
    fiyatFarki: {
      aktifMi: false,
      mod: "2024_artirimli_b100",
      bKatsayisi: HAKEDIS_2024_MEVZUAT.B_KATSAYISI_2024_ARTIRIMLI,
      temelEndeksI0: params.latestEndeks || 3250,
      guncelEndeksIn: params.latestEndeks || 3250,
      iscilikKatsayisiA1: 0.3,
      malzemeKatsayisiA2: 0.5,
      akaryakitKatsayisiB1: 0.1,
      makineKatsayisiB2: 0.1,
    },
    kesintiler: {
      stopajOrani: params.tur === "Yapım" ? 0.05 : 0,
      damgaVergisiOrani: 0.00948,
      kararPuluOrani: 0.00569,
      kdvOrani: 0.2,
      kdvTevkifatOraniPay: tevkifat.pay,
      kdvTevkifatOraniPayda: tevkifat.payda,
      avansMahsubu: 0,
      cezaVeDigerKesintiler: 0,
      teminatKesintisiOrani: 0,
      tevkifatAltSiniri: HAKEDIS_2024_MEVZUAT.KDV_TEVKIFAT_ALT_SINIRI,
      damgaVergisiUstSiniri: HAKEDIS_2024_MEVZUAT.DAMGA_VERGISI_UST_SINIRI,
    },
    tevkifatAltSinirAktif: true,
    damgaTavaniAktif: true,
  };
}

export function DosyaHakedisPanel({
  dosyaId,
  dosyaNo,
  tur,
  winnerFirma,
  firmalar,
  kalemler: dosyaKalemler,
}: DosyaHakedisPanelProps): React.JSX.Element {
  const navigate = useNavigate();
  const storageKey = useMemo(
    () => getStorageKey(dosyaId, dosyaNo),
    [dosyaId, dosyaNo],
  );

  const [records, setRecords] = useState<DosyaHakedisKaydi[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [latestEndeksInfo, setLatestEndeksInfo] = useState(() =>
    yiUfeService.getLatest()
  );

  // Yİ-ÜFE verisini yükle
  useEffect(() => {
    void yiUfeService.loadFromDatabase().then(() => {
      setLatestEndeksInfo(yiUfeService.getLatest());
    });
  }, []);

  // localStorage'dan yükle
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as DosyaHakedisKaydi[];
        if (Array.isArray(parsed)) {
          setRecords(parsed);
          setSelectedId(parsed[0]?.id ?? null);
          return;
        }
      }
    } catch {
      // bozuk veri varsa sıfırdan başla
    }
    setRecords([]);
    setSelectedId(null);
  }, [storageKey]);

  const persistRecords = (next: DosyaHakedisKaydi[]): void => {
    setRecords(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // localStorage kotası doluysa sessizce devam et
    }
  };

  const activeRecord = useMemo(
    () => records.find((r) => r.id === selectedId) ?? records[0] ?? null,
    [records, selectedId],
  );

  const updateActive = (
    updater: (rec: DosyaHakedisKaydi) => DosyaHakedisKaydi,
  ): void => {
    if (!activeRecord) return;
    const next = records.map((r) =>
      r.id === activeRecord.id ? updater(r) : r
    );
    persistRecords(next);
  };

  const handleAddHakedis = (targetFirma?: DosyaDetayV2Firma | null): void => {
    const nextNo =
      records.length > 0
        ? Math.max(...records.map((r) => r.hakedisNo)) + 1
        : 1;
    const rec = createNewRecord({
      nextNo,
      tur,
      firma: targetFirma ?? winnerFirma,
      dosyaKalemler,
      previousRecords: records,
      latestEndeks: latestEndeksInfo.endeks,
    });
    const next = [...records, rec];
    persistRecords(next);
    setSelectedId(rec.id);
  };

  const handleDeleteRecord = (id: string): void => {
    const next = records.filter((r) => r.id !== id);
    persistRecords(next);
    if (selectedId === id) {
      setSelectedId(next[0]?.id ?? null);
    }
  };

  const handleSyncKalemlerFromDosya = (): void => {
    if (!activeRecord) return;
    const synced = buildInitialKalemler(dosyaKalemler);
    if (synced.length === 0) return;
    updateActive((rec) => ({ ...rec, kalemler: synced }));
  };

  const handleAddCustomKalem = (): void => {
    if (!activeRecord) return;
    const nextIdx = activeRecord.kalemler.length + 1;
    updateActive((rec) => ({
      ...rec,
      kalemler: [
        ...rec.kalemler,
        {
          id: `hk-custom-${Date.now()}`,
          pozNo: `POZ-${String(nextIdx).padStart(2, "0")}`,
          aciklama: "Yeni İmalat / Hizmet Kalemi",
          birim: "Adet",
          sozlesmeMiktar: 1,
          birimFiyat: 0,
          oncekiMetraj: 0,
          buHakedisMetraj: 1,
        },
      ],
    }));
  };

  const handleRemoveKalem = (kalemId: string): void => {
    if (!activeRecord) return;
    updateActive((rec) => ({
      ...rec,
      kalemler: rec.kalemler.filter((k) => k.id !== kalemId),
    }));
  };

  // Hesaplamalar (saf domain fonksiyonları)
  const metrajResult = useMemo(
    () =>
      activeRecord
        ? calculateMetrajTotals(activeRecord.kalemler)
        : calculateMetrajTotals([]),
    [activeRecord],
  );

  const fiyatFarkiResult = useMemo(
    () =>
      activeRecord
        ? calculateFiyatFarki(
            metrajResult.buHakedisImalatTutari,
            activeRecord.fiyatFarki,
          )
        : null,
    [activeRecord, metrajResult.buHakedisImalatTutari],
  );

  const brutHakedis =
    metrajResult.buHakedisImalatTutari + (fiyatFarkiResult?.fiyatFarkiTutari ?? 0);

  const kesintiResult = useMemo(() => {
    if (!activeRecord) return null;
    return calculateKesintilerVeNet(brutHakedis, {
      ...activeRecord.kesintiler,
      tevkifatAltSiniri: activeRecord.tevkifatAltSinirAktif
        ? activeRecord.kesintiler.tevkifatAltSiniri ??
          HAKEDIS_2024_MEVZUAT.KDV_TEVKIFAT_ALT_SINIRI
        : 0,
      damgaVergisiUstSiniri: activeRecord.damgaTavaniAktif
        ? activeRecord.kesintiler.damgaVergisiUstSiniri ??
          HAKEDIS_2024_MEVZUAT.DAMGA_VERGISI_UST_SINIRI
        : 0,
    });
  }, [activeRecord, brutHakedis]);

  // Tüm hakedişlerin toplamı (özet şerit için)
  const toplamHakedisOzeti = useMemo(() => {
    let toplamImalat = 0;
    let toplamNet = 0;
    for (const r of records) {
      const m = calculateMetrajTotals(r.kalemler);
      const ff = calculateFiyatFarki(m.buHakedisImalatTutari, r.fiyatFarki);
      const brut = m.buHakedisImalatTutari + ff.fiyatFarkiTutari;
      const k = calculateKesintilerVeNet(brut, {
        ...r.kesintiler,
        tevkifatAltSiniri: r.tevkifatAltSinirAktif
          ? r.kesintiler.tevkifatAltSiniri ??
            HAKEDIS_2024_MEVZUAT.KDV_TEVKIFAT_ALT_SINIRI
          : 0,
        damgaVergisiUstSiniri: r.damgaTavaniAktif
          ? r.kesintiler.damgaVergisiUstSiniri ??
            HAKEDIS_2024_MEVZUAT.DAMGA_VERGISI_UST_SINIRI
          : 0,
      });
      toplamImalat += m.buHakedisImalatTutari;
      toplamNet += k.netOdenecekTutar;
    }
    const sozlesmeBedeli = winnerFirma?.teklifToplami || 0;
    const kalan = Math.max(0, sozlesmeBedeli - toplamImalat);
    return { toplamImalat, toplamNet, sozlesmeBedeli, kalan };
  }, [records, winnerFirma]);

  const firmaOptions = useMemo(() => {
    const list: DosyaDetayV2Firma[] = [];
    if (winnerFirma) list.push(winnerFirma);
    for (const f of firmalar) {
      if (!list.some((x) => x.unvan === f.unvan && (x.id ?? null) === (f.id ?? null))) {
        list.push(f);
      }
    }
    return list;
  }, [winnerFirma, firmalar]);

  return (
    <div className="flex flex-col gap-4">
      {/* ═══ Üst Başlık ve 2024 Mevzuat Bilgi Bandı ═══ */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-400 dark:border-emerald-800/60">
              <Hammer className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Hakediş Yönetimi
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <Scale className="h-3 w-3" />
                  2024 Mevzuat Uyumlu
                </span>
                <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                  4735 Geçici Md. 7 • 50 Seri KDV • 68 Seri DV
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Kazanan firmaya bağlı ara/kesin hakediş raporları oluşturun;
                Yİ-ÜFE artırımlı fiyat farkı, 6.900 TL KDV tevkifat alt sınırı
                ve 2024 damga vergisi tavanını otomatik uygulayın.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleAddHakedis(winnerFirma)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 cursor-pointer transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>
                {winnerFirma
                  ? "Kazanan Firmaya Hakediş Ekle"
                  : "Yeni Hakediş Ekle"}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void navigate({ to: APP_ROUTES.HAKEDIS as never })}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Hakediş Masası</span>
            </button>
          </div>
        </div>

        {/* Mal Alımı için Mevzuat 40666 Bilgi Uyarısı */}
        {tur === "Mal" && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/80 px-3 py-2 text-[11px] text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-300">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              <strong>Mevzuat No: 40666 Notu:</strong> Bu dosya{" "}
              <strong>Mal Alımı</strong> türündedir. Tek seferlik teslimatlarda
              teslim-tesellüm ve fatura esastır; ancak{" "}
              <strong>kısmi teslimat / dönemsel ödeme</strong> içeren mal
              alımlarında kazanan firmaya hakediş düzenleyebilirsiniz.
            </span>
          </div>
        )}
      </div>

      {/* ═══ Özet KPI Kartları ═══ */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <Trophy className="h-3.5 w-3.5 text-emerald-600" />
            <span>Kazanan Firma (Yüklenici)</span>
          </div>
          <p className="mt-1 truncate text-xs font-extrabold text-slate-900 dark:text-white">
            {winnerFirma?.unvan || "Henüz belirlenmedi"}
          </p>
          <p className="mt-0.5 text-[10px] font-mono text-slate-400">
            {winnerFirma?.vergiNo ? `VKN: ${winnerFirma.vergiNo}` : "—"}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Sözleşme / Kazanan Teklif
          </span>
          <p className="mt-1 text-base font-black text-slate-900 dark:text-white">
            {toplamHakedisOzeti.sozlesmeBedeli > 0
              ? fmt(toplamHakedisOzeti.sozlesmeBedeli)
              : "—"}
          </p>
          <p className="text-[10px] text-slate-400">KDV Hariç</p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Toplam Hakediş ({records.length} adet)
          </span>
          <p className="mt-1 text-base font-black text-blue-700 dark:text-blue-400">
            {fmt(toplamHakedisOzeti.toplamImalat)}
          </p>
          <p className="text-[10px] text-slate-400">
            Kalan: {fmt(toplamHakedisOzeti.kalan)}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Toplam Net Ödenecek
          </span>
          <p className="mt-1 text-base font-black text-emerald-700 dark:text-emerald-400">
            {fmt(toplamHakedisOzeti.toplamNet)}
          </p>
          <p className="text-[10px] text-slate-400">
            KDV ve yasal kesintiler dahil
          </p>
        </div>
      </div>

      {/* ═══ Boş Durum ═══ */}
      {records.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center dark:border-slate-700 dark:bg-slate-900">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50 dark:text-emerald-400">
            <FileSpreadsheet className="h-6 w-6" />
          </div>
          <h3 className="mt-3 text-sm font-extrabold text-slate-900 dark:text-white">
            Bu dosya için henüz hakediş eklenmedi
          </h3>
          <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
            {winnerFirma ? (
              <>
                <strong>{winnerFirma.unvan}</strong> firmasına 2024
                yönetmeliğine uygun ilk hakediş kaydını ekleyebilirsiniz.
              </>
            ) : (
              "Kazanan firma seçildikten sonra veya şimdi manuel olarak ilk hakediş kaydını oluşturabilirsiniz."
            )}
          </p>
          <button
            type="button"
            onClick={() => handleAddHakedis(winnerFirma)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>1. Hakedişi Oluştur</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          {/* Sol: Hakediş Listesi */}
          <aside className="flex flex-col gap-2 xl:col-span-3">
            {records.map((rec) => {
              const isSelected = activeRecord?.id === rec.id;
              const m = calculateMetrajTotals(rec.kalemler);
              return (
                <div
                  key={rec.id}
                  onClick={() => setSelectedId(rec.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      setSelectedId(rec.id);
                    }
                  }}
                  className={cn(
                    "group flex flex-col gap-1.5 rounded-2xl border p-3 text-left transition-all cursor-pointer",
                    isSelected
                      ? "border-emerald-400 bg-emerald-50/70 shadow-xs dark:border-emerald-700 dark:bg-emerald-950/30"
                      : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                      {rec.hakedisNo}. Hakediş
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[9.5px] font-bold border",
                          rec.durum === "odendi"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                            : rec.durum === "onayli"
                            ? "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300"
                            : "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300",
                        )}
                      >
                        {rec.durum === "odendi"
                          ? "Ödendi"
                          : rec.durum === "onayli"
                          ? "Onaylı"
                          : "Taslak"}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteRecord(rec.id);
                        }}
                        className="rounded-lg p-1 text-slate-400 opacity-0 transition-opacity hover:bg-red-50 hover:text-red-600 group-hover:opacity-100 cursor-pointer"
                        title="Hakedişi Sil"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <p className="truncate text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {rec.firmaUnvan}
                  </p>
                  <div className="flex items-center justify-between text-[10.5px] text-slate-500 dark:text-slate-400">
                    <span>{rec.tarih}</span>
                    <span className="font-bold text-slate-800 dark:text-slate-100">
                      {fmt(m.buHakedisImalatTutari)}
                    </span>
                  </div>
                </div>
              );
            })}
          </aside>

          {/* Sağ: Aktif Hakediş Detay & 2024 Hesaplama */}
          {activeRecord && kesintiResult && fiyatFarkiResult && (
            <div className="flex flex-col gap-4 xl:col-span-9">
              {/* Firma & Genel Bilgiler */}
              <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white">
                    <Building2 className="h-4 w-4 text-emerald-600" />
                    {activeRecord.hakedisNo}. Hakediş Bilgileri &amp; Yüklenici
                  </h3>
                  <div className="flex items-center gap-2">
                    <select
                      value={activeRecord.durum}
                      onChange={(e) =>
                        updateActive((rec) => ({
                          ...rec,
                          durum: e.target.value as DosyaHakedisKaydi["durum"],
                        }))
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <option value="taslak">Durum: Taslak</option>
                      <option value="onayli">Durum: Onaylı</option>
                      <option value="odendi">Durum: Ödendi</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                  <label className="md:col-span-2 flex flex-col gap-1">
                    <span className="text-[10.5px] font-bold text-slate-500">
                      Bağlı Firma (Varsayılan: Kazanan Firma)
                    </span>
                    <select
                      value={activeRecord.firmaUnvan}
                      onChange={(e) => {
                        const found = firmaOptions.find(
                          (f) => f.unvan === e.target.value,
                        );
                        updateActive((rec) => ({
                          ...rec,
                          firmaId: found?.id ?? null,
                          firmaUnvan: found?.unvan ?? e.target.value,
                          firmaVergiNo: found?.vergiNo ?? null,
                        }));
                      }}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      {firmaOptions.length > 0 ? (
                        firmaOptions.map((f) => (
                          <option key={`${f.id ?? "x"}-${f.unvan}`} value={f.unvan}>
                            {f.isWinner ? "★ " : ""}
                            {f.unvan}
                            {f.isWinner ? " (Kazanan)" : ""}
                          </option>
                        ))
                      ) : (
                        <option value={activeRecord.firmaUnvan}>
                          {activeRecord.firmaUnvan}
                        </option>
                      )}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[10.5px] font-bold text-slate-500">
                      Hakediş Türü
                    </span>
                    <select
                      value={activeRecord.hakedisTuru}
                      onChange={(e) =>
                        updateActive((rec) => ({
                          ...rec,
                          hakedisTuru: e.target
                            .value as DosyaHakedisKaydi["hakedisTuru"],
                        }))
                      }
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <option value="ara_hakedis">Ara Hakediş</option>
                      <option value="kesin_hakedis">Kesin Hakediş</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1">
                    <span className="text-[10.5px] font-bold text-slate-500">
                      Hakediş Tarihi
                    </span>
                    <input
                      type="date"
                      value={activeRecord.tarih}
                      onChange={(e) =>
                        updateActive((rec) => ({ ...rec, tarih: e.target.value }))
                      }
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </label>
                </div>
              </section>

              {/* İmalat / Kalem Metraj Tablosu */}
              <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
                    Kalem / Metraj Cetveli ({activeRecord.kalemler.length})
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    {dosyaKalemler.length > 0 && (
                      <button
                        type="button"
                        onClick={handleSyncKalemlerFromDosya}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Dosyadan Yenile
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleAddCustomKalem}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      Kalem Ekle
                    </button>
                  </div>
                </div>

                {activeRecord.kalemler.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                    Henüz kalem eklenmemiş. &quot;Kalem Ekle&quot; ile metraj
                    veya götürü bedel satırı ekleyebilirsiniz.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[10.5px] font-bold text-slate-500 dark:border-slate-800">
                          <th className="py-1.5 pr-2">Poz / Açıklama</th>
                          <th className="py-1.5 pr-2 text-right">Birim Fiyat</th>
                          <th className="py-1.5 pr-2 text-right">Sözleşme Mik.</th>
                          <th className="py-1.5 pr-2 text-right">Önceki</th>
                          <th className="py-1.5 pr-2 text-right">Bu Hakediş</th>
                          <th className="py-1.5 pr-2 text-right">Tutar</th>
                          <th className="py-1.5" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {activeRecord.kalemler.map((k) => {
                          const satirTutar =
                            (Number(k.buHakedisMetraj) || 0) *
                            (Number(k.birimFiyat) || 0);
                          return (
                            <tr key={k.id}>
                              <td className="py-1.5 pr-2 min-w-[200px]">
                                <input
                                  type="text"
                                  value={k.aciklama}
                                  onChange={(e) =>
                                    updateActive((rec) => ({
                                      ...rec,
                                      kalemler: rec.kalemler.map((it) =>
                                        it.id === k.id
                                          ? { ...it, aciklama: e.target.value }
                                          : it,
                                      ),
                                    }))
                                  }
                                  className="w-full rounded-lg border border-transparent bg-transparent px-1.5 py-1 text-xs font-semibold text-slate-800 hover:border-slate-200 focus:border-blue-400 focus:bg-white focus:outline-none dark:text-slate-100 dark:focus:bg-slate-800"
                                />
                              </td>
                              <td className="py-1.5 pr-2 text-right">
                                <input
                                  type="number"
                                  step="0.01"
                                  value={k.birimFiyat}
                                  onChange={(e) =>
                                    updateActive((rec) => ({
                                      ...rec,
                                      kalemler: rec.kalemler.map((it) =>
                                        it.id === k.id
                                          ? {
                                              ...it,
                                              birimFiyat:
                                                parseFloat(e.target.value) || 0,
                                            }
                                          : it,
                                      ),
                                    }))
                                  }
                                  className="w-24 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-right text-xs dark:border-slate-700 dark:bg-slate-800"
                                />
                              </td>
                              <td className="py-1.5 pr-2 text-right text-slate-500 whitespace-nowrap">
                                {k.sozlesmeMiktar} {k.birim}
                              </td>
                              <td className="py-1.5 pr-2 text-right">
                                <input
                                  type="number"
                                  step="0.01"
                                  value={k.oncekiMetraj}
                                  onChange={(e) =>
                                    updateActive((rec) => ({
                                      ...rec,
                                      kalemler: rec.kalemler.map((it) =>
                                        it.id === k.id
                                          ? {
                                              ...it,
                                              oncekiMetraj:
                                                parseFloat(e.target.value) || 0,
                                            }
                                          : it,
                                      ),
                                    }))
                                  }
                                  className="w-20 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-right text-xs dark:border-slate-700 dark:bg-slate-800"
                                />
                              </td>
                              <td className="py-1.5 pr-2 text-right">
                                <input
                                  type="number"
                                  step="0.01"
                                  value={k.buHakedisMetraj}
                                  onChange={(e) =>
                                    updateActive((rec) => ({
                                      ...rec,
                                      kalemler: rec.kalemler.map((it) =>
                                        it.id === k.id
                                          ? {
                                              ...it,
                                              buHakedisMetraj:
                                                parseFloat(e.target.value) || 0,
                                            }
                                          : it,
                                      ),
                                    }))
                                  }
                                  className="w-20 rounded-lg border border-emerald-300 bg-emerald-50/50 px-2 py-1 text-right text-xs font-bold text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-300"
                                />
                              </td>
                              <td className="py-1.5 pr-2 text-right font-bold text-slate-900 dark:text-white whitespace-nowrap">
                                {fmt(satirTutar)}
                              </td>
                              <td className="py-1.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveKalem(k.id)}
                                  className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer"
                                  title="Satırı Sil"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* 2024 Fiyat Farkı + Kesintiler */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                {/* 4735 Geçici Md. 7 Fiyat Farkı */}
                <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white">
                      <Calculator className="h-4 w-4 text-blue-600" />
                      Fiyat Farkı (4735 Geçici Md. 7)
                    </h3>
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeRecord.fiyatFarki.aktifMi}
                        onChange={(e) =>
                          updateActive((rec) => ({
                            ...rec,
                            fiyatFarki: {
                              ...rec.fiyatFarki,
                              aktifMi: e.target.checked,
                            },
                          }))
                        }
                        className="rounded border-slate-300 text-emerald-600"
                      />
                      Aktif
                    </label>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <label className="sm:col-span-2 flex flex-col gap-1">
                      <span className="text-[10.5px] font-bold text-slate-500">
                        2024 Fiyat Farkı Modu
                      </span>
                      <select
                        value={activeRecord.fiyatFarki.mod || "2024_artirimli_b100"}
                        disabled={!activeRecord.fiyatFarki.aktifMi}
                        onChange={(e) => {
                          const mod = e.target.value as FiyatFarkiModu;
                          updateActive((rec) => ({
                            ...rec,
                            fiyatFarki: {
                              ...rec.fiyatFarki,
                              mod,
                              bKatsayisi:
                                mod === "2024_toki_b115"
                                  ? HAKEDIS_2024_MEVZUAT.B_KATSAYISI_2024_TOKI
                                  : mod === "2024_artirimli_b100"
                                  ? HAKEDIS_2024_MEVZUAT
                                      .B_KATSAYISI_2024_ARTIRIMLI
                                  : HAKEDIS_2024_MEVZUAT.B_KATSAYISI_STANDART,
                            },
                          }));
                        }}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-800 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      >
                        <option value="2024_artirimli_b100">
                          2024 Artırımlı (Geçici Md. 7 — B=1,00)
                        </option>
                        <option value="2024_toki_b115">
                          2024 TOKİ Konut Artırımlı (B=1,15)
                        </option>
                        <option value="2024_hukumsuz_ek15">
                          Sözleşmede Hüküm Yok (Yİ-ÜFE × %15)
                        </option>
                        <option value="standart">Standart (B=0,90)</option>
                      </select>
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[10.5px] font-bold text-slate-500">
                        Temel Yİ-ÜFE (I0)
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        disabled={!activeRecord.fiyatFarki.aktifMi}
                        value={activeRecord.fiyatFarki.temelEndeksI0}
                        onChange={(e) =>
                          updateActive((rec) => ({
                            ...rec,
                            fiyatFarki: {
                              ...rec.fiyatFarki,
                              temelEndeksI0: parseFloat(e.target.value) || 0,
                            },
                          }))
                        }
                        className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-mono disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[10.5px] font-bold text-slate-500">
                        Güncel Yİ-ÜFE (In)
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        disabled={!activeRecord.fiyatFarki.aktifMi}
                        value={activeRecord.fiyatFarki.guncelEndeksIn}
                        onChange={(e) =>
                          updateActive((rec) => ({
                            ...rec,
                            fiyatFarki: {
                              ...rec.fiyatFarki,
                              guncelEndeksIn: parseFloat(e.target.value) || 0,
                            },
                          }))
                        }
                        className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-mono disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
                      />
                    </label>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11px] dark:bg-slate-800/60">
                    <span className="text-slate-500 dark:text-slate-400">
                      Son Yİ-ÜFE:{" "}
                      <strong>
                        {AY_ISIMLERI[latestEndeksInfo.ay - 1]}{" "}
                        {latestEndeksInfo.yil} ({latestEndeksInfo.endeks})
                      </strong>
                    </span>
                    <button
                      type="button"
                      disabled={!activeRecord.fiyatFarki.aktifMi}
                      onClick={() =>
                        updateActive((rec) => ({
                          ...rec,
                          fiyatFarki: {
                            ...rec.fiyatFarki,
                            guncelEndeksIn: latestEndeksInfo.endeks,
                          },
                        }))
                      }
                      className="font-bold text-blue-600 hover:underline disabled:opacity-40 cursor-pointer"
                    >
                      In&apos;e Aktar
                    </button>
                  </div>

                  <div className="mt-auto flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs dark:border-slate-800">
                    <span className="text-slate-500">
                      Pn: {fiyatFarkiResult.endeksKatsayisiPn.toFixed(4)} • B:{" "}
                      {fiyatFarkiResult.bKatsayisi.toFixed(2)}
                    </span>
                    <span className="font-extrabold text-blue-700 dark:text-blue-400">
                      +{fmt(fiyatFarkiResult.fiyatFarkiTutari)}
                    </span>
                  </div>
                </section>

                {/* 2024 Kesintiler & KDV Tevkifat */}
                <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 flex flex-col gap-3">
                  <h3 className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white">
                    <Scale className="h-4 w-4 text-emerald-600" />
                    Kesintiler &amp; 2024 KDV Tevkifatı
                  </h3>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <label className="sm:col-span-2 flex flex-col gap-1">
                      <span className="text-[10.5px] font-bold text-slate-500">
                        KDV Tevkifat Oranı (50 Seri KDV Tebliği)
                      </span>
                      <select
                        value={
                          TEVKIFAT_PRESETS.find(
                            (p) =>
                              p.pay ===
                                activeRecord.kesintiler.kdvTevkifatOraniPay &&
                              p.payda ===
                                activeRecord.kesintiler.kdvTevkifatOraniPayda,
                          )?.id ?? "custom"
                        }
                        onChange={(e) => {
                          const preset = TEVKIFAT_PRESETS.find(
                            (p) => p.id === e.target.value,
                          );
                          if (!preset) return;
                          updateActive((rec) => ({
                            ...rec,
                            kesintiler: {
                              ...rec.kesintiler,
                              kdvTevkifatOraniPay: preset.pay,
                              kdvTevkifatOraniPayda: preset.payda,
                            },
                          }));
                        }}
                        className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                      >
                        {TEVKIFAT_PRESETS.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[10.5px] font-bold text-slate-500">
                        Stopaj (%)
                      </span>
                      <input
                        type="number"
                        step="0.5"
                        value={+(activeRecord.kesintiler.stopajOrani * 100).toFixed(2)}
                        onChange={(e) =>
                          updateActive((rec) => ({
                            ...rec,
                            kesintiler: {
                              ...rec.kesintiler,
                              stopajOrani: (parseFloat(e.target.value) || 0) / 100,
                            },
                          }))
                        }
                        className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[10.5px] font-bold text-slate-500">
                        Teminat Kesintisi (%)
                      </span>
                      <input
                        type="number"
                        step="0.5"
                        value={
                          +(
                            activeRecord.kesintiler.teminatKesintisiOrani * 100
                          ).toFixed(2)
                        }
                        onChange={(e) =>
                          updateActive((rec) => ({
                            ...rec,
                            kesintiler: {
                              ...rec.kesintiler,
                              teminatKesintisiOrani:
                                (parseFloat(e.target.value) || 0) / 100,
                            },
                          }))
                        }
                        className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[10.5px] font-bold text-slate-500">
                        Avans Mahsubu (TL)
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        value={activeRecord.kesintiler.avansMahsubu}
                        onChange={(e) =>
                          updateActive((rec) => ({
                            ...rec,
                            kesintiler: {
                              ...rec.kesintiler,
                              avansMahsubu: parseFloat(e.target.value) || 0,
                            },
                          }))
                        }
                        className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                      />
                    </label>

                    <label className="flex flex-col gap-1">
                      <span className="text-[10.5px] font-bold text-slate-500">
                        Ceza / Diğer Kesinti (TL)
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        value={activeRecord.kesintiler.cezaVeDigerKesintiler}
                        onChange={(e) =>
                          updateActive((rec) => ({
                            ...rec,
                            kesintiler: {
                              ...rec.kesintiler,
                              cezaVeDigerKesintiler:
                                parseFloat(e.target.value) || 0,
                            },
                          }))
                        }
                        className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800"
                      />
                    </label>
                  </div>

                  <div className="flex flex-col gap-1.5 pt-1">
                    <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeRecord.tevkifatAltSinirAktif}
                        onChange={(e) =>
                          updateActive((rec) => ({
                            ...rec,
                            tevkifatAltSinirAktif: e.target.checked,
                          }))
                        }
                        className="rounded border-slate-300 text-emerald-600"
                      />
                      <span>
                        2024 Tevkifat alt sınırı uygula (
                        <strong>6.900,00 TL</strong> KDV dahil)
                      </span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeRecord.damgaTavaniAktif}
                        onChange={(e) =>
                          updateActive((rec) => ({
                            ...rec,
                            damgaTavaniAktif: e.target.checked,
                          }))
                        }
                        className="rounded border-slate-300 text-emerald-600"
                      />
                      <span>
                        2024 Damga Vergisi tavanı (
                        <strong>17.006.516,30 TL</strong>)
                      </span>
                    </label>
                  </div>

                  {kesintiResult.tevkifatAltSinirNedeniyleAtlandi && (
                    <div className="flex items-start gap-2 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-2 text-[11px] text-blue-800 dark:border-blue-800/60 dark:bg-blue-950/30 dark:text-blue-300">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>
                        KDV dahil tutar 6.900 TL sınırının altında olduğu için
                        tevkifat otomatik <strong>0 TL</strong> uygulandı (50
                        Seri No.lu KDV Tebliği).
                      </span>
                    </div>
                  )}
                </section>
              </div>

              {/* Tahakkuk / Özet Tablosu */}
              <section className="rounded-2xl border border-emerald-200/90 bg-gradient-to-br from-emerald-50/60 via-white to-white p-4 shadow-xs dark:border-emerald-900/60 dark:from-emerald-950/20 dark:via-slate-900 dark:to-slate-900">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-xs font-extrabold text-slate-900 dark:text-white">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    {activeRecord.hakedisNo}. Hakediş Tahakkuk Özeti
                  </h3>
                  <span className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                    7491 s.K. uyarınca tevkif edilen KDV indiriminde ödeme şartı
                    aranır
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs sm:grid-cols-3 lg:grid-cols-4">
                  <div>
                    <span className="block text-[10.5px] text-slate-500">
                      İmalat Tutarı
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      {fmt(metrajResult.buHakedisImalatTutari)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10.5px] text-slate-500">
                      Fiyat Farkı
                    </span>
                    <span className="font-bold text-blue-700 dark:text-blue-400">
                      +{fmt(fiyatFarkiResult.fiyatFarkiTutari)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10.5px] text-slate-500">
                      Brüt Hakediş
                    </span>
                    <span className="font-extrabold text-slate-900 dark:text-white">
                      {fmt(kesintiResult.brutHakedisTutari)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10.5px] text-slate-500">
                      KDV (%{Math.round(activeRecord.kesintiler.kdvOrani * 100)})
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">
                      +{fmt(kesintiResult.hesaplananKdv)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10.5px] text-slate-500">
                      Damga Vergisi (‰9,48)
                    </span>
                    <span className="font-semibold text-rose-600 dark:text-rose-400">
                      -{fmt(kesintiResult.hesaplananDamga)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10.5px] text-slate-500">
                      Karar Pulu (‰5,69)
                    </span>
                    <span className="font-semibold text-rose-600 dark:text-rose-400">
                      -{fmt(kesintiResult.hesaplananKararPulu)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10.5px] text-slate-500">
                      KDV Tevkifatı ({activeRecord.kesintiler.kdvTevkifatOraniPay}
                      /{activeRecord.kesintiler.kdvTevkifatOraniPayda})
                    </span>
                    <span className="font-semibold text-rose-600 dark:text-rose-400">
                      -{fmt(kesintiResult.hesaplananKdvTevkifat)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10.5px] text-slate-500">
                      Stopaj / Teminat / Diğer
                    </span>
                    <span className="font-semibold text-rose-600 dark:text-rose-400">
                      -
                      {fmt(
                        kesintiResult.hesaplananStopaj +
                          kesintiResult.hesaplananTeminatKesintisi +
                          (activeRecord.kesintiler.avansMahsubu || 0) +
                          (activeRecord.kesintiler.cezaVeDigerKesintiler || 0),
                      )}
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-200/80 pt-3 dark:border-emerald-900/60">
                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    Toplam Kesinti:{" "}
                    <strong className="text-rose-600 dark:text-rose-400">
                      -{fmt(kesintiResult.toplamKesintiler)}
                    </strong>
                    {kesintiResult.damgaTavaniUygulandi && (
                      <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                        2024 DV Tavanı Uygulandı
                      </span>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="block text-[10.5px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
                      Net Ödenecek Tutar
                    </span>
                    <span className="text-xl font-black text-emerald-700 dark:text-emerald-300">
                      {fmt(kesintiResult.netOdenecekTutar)}
                    </span>
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
