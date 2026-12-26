import { useMemo, useState } from "react";
import type {
  TeminBelgeItem,
  TeminBelgeUpdatePatch,
} from "../../../system/takip/components/takip.types";
import { type Doc } from "./types";
import { Btn, Icon } from "./uiPrimitives";

const DURUM_OPTIONS = [
  { value: "hazirlanacak", label: "Hazırlanacak" },
  { value: "hazirlaniyor", label: "Hazırlanıyor" },
  { value: "beklemede", label: "Beklemede" },
  { value: "tamamlandi", label: "Tamamlandı" },
] as const;

function normalizeText(raw?: string | null): string {
  return (raw || "")
    .toLocaleLowerCase("tr-TR")
    .replace(/[^a-zçğıöşü0-9]+/g, " ")
    .trim();
}

function matchStandardDoc(belgeAdi: string, standardDocs: Doc[]): Doc | undefined {
  const dbNorm = normalizeText(belgeAdi);
  if (!dbNorm) return undefined;
  return standardDocs.find((base) => {
    const targetNorm = normalizeText(base.n);
    return (
      dbNorm === targetNorm ||
      dbNorm.includes(targetNorm) ||
      targetNorm.includes(dbNorm)
    );
  });
}

interface RowDraft {
  belge_adi: string;
  durum: string;
  is_signed: number;
}

export interface BelgeYonetimPanelProps {
  onClose: () => void;
  dbBelgeler: TeminBelgeItem[];
  standardDocs: Doc[];
  onCreate: (belgeAdi: string, isSigned: boolean) => Promise<void>;
  onUpdate: (belgeId: number, patch: TeminBelgeUpdatePatch) => Promise<void>;
  onDelete: (belgeId: number) => Promise<void>;
}

export function BelgeYonetimPanel({
  onClose,
  dbBelgeler,
  standardDocs,
  onCreate,
  onUpdate,
  onDelete,
}: BelgeYonetimPanelProps) {
  const [drafts, setDrafts] = useState<Record<number, RowDraft>>({});
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [newName, setNewName] = useState("");
  const [newSigned, setNewSigned] = useState(false);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");

  const getDraft = (row: TeminBelgeItem): RowDraft =>
    drafts[row.id] ?? {
      belge_adi: row.belge_adi || "",
      durum: row.durum || "hazirlaniyor",
      is_signed: row.is_signed ? 1 : 0,
    };

  const setDraftField = <K extends keyof RowDraft>(
    row: TeminBelgeItem,
    key: K,
    value: RowDraft[K],
  ) => {
    setDrafts((prev) => ({
      ...prev,
      [row.id]: {
        ...getDraft(row),
        [key]: value,
      },
    }));
  };

  const isDirty = (row: TeminBelgeItem): boolean => {
    const d = drafts[row.id];
    if (!d) return false;
    return (
      d.belge_adi !== (row.belge_adi || "") ||
      d.durum !== (row.durum || "hazirlaniyor") ||
      d.is_signed !== (row.is_signed ? 1 : 0)
    );
  };

  const missingStandardDocs = useMemo(() => {
    return standardDocs.filter(
      (base) => !dbBelgeler.some((row) => matchStandardDoc(row.belge_adi, [base])),
    );
  }, [standardDocs, dbBelgeler]);

  const filteredRows = useMemo(() => {
    const q = normalizeText(search);
    if (!q) return dbBelgeler;
    return dbBelgeler.filter((r) => normalizeText(r.belge_adi).includes(q));
  }, [dbBelgeler, search]);

  const allChecked =
    filteredRows.length > 0 &&
    filteredRows.every((r) => selectedIds.includes(r.id));

  const handleSaveRow = async (row: TeminBelgeItem) => {
    const d = getDraft(row);
    if (!d.belge_adi.trim()) return;
    setBusy(true);
    try {
      await onUpdate(row.id, {
        belge_adi: d.belge_adi.trim(),
        durum: d.durum,
        is_signed: d.is_signed,
      });
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[row.id];
        return next;
      });
    } finally {
      setBusy(false);
    }
  };

  const handleAddNew = async () => {
    const name = newName.trim();
    if (!name) return;
    setBusy(true);
    try {
      await onCreate(name, newSigned);
      setNewName("");
      setNewSigned(false);
    } finally {
      setBusy(false);
    }
  };

  const handleBulkSign = async (signed: boolean) => {
    if (selectedIds.length === 0) return;
    setBusy(true);
    try {
      for (const id of selectedIds) {
        await onUpdate(id, { is_signed: signed ? 1 : 0 });
      }
      setSelectedIds([]);
      setDrafts({});
    } finally {
      setBusy(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setBusy(true);
    try {
      for (const id of selectedIds) {
        await onDelete(id);
      }
      setSelectedIds([]);
      setDrafts({});
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label="Belge Kayıtlarını Yönet"
      className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-800 dark:ring-white/10"
    >
      {/* Başlık */}
      <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5 dark:border-slate-700">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Belge Kayıtlarını Yönet
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            DATA_TeminBelge · {dbBelgeler.length} kayıtlı ·{" "}
            {missingStandardDocs.length} eksik
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Paneli kapat"
          className="grid size-7 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-700 dark:hover:text-white cursor-pointer"
        >
          <Icon name="x" className="size-4" />
        </button>
      </div>

      {/* Yeni kayıt + arama + toplu işlem */}
      <div className="mb-3 space-y-2 rounded-xl bg-slate-50/80 p-2.5 dark:bg-slate-900/50">
        <div className="flex flex-wrap items-center gap-2">
          <input
            list="standart-belge-listesi"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Yeni belge adı yazın veya seçin..."
            className="min-w-[180px] flex-1 rounded-lg border-0 bg-white px-2.5 py-1.5 text-xs ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-blue-500 dark:bg-slate-900 dark:text-white dark:ring-slate-700"
          />
          <datalist id="standart-belge-listesi">
            {missingStandardDocs.map((d) => (
              <option key={d.id} value={d.n} />
            ))}
          </datalist>
          <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={newSigned}
              onChange={(e) => setNewSigned(e.target.checked)}
              className="size-3.5 rounded border-slate-300 text-emerald-600"
            />
            İmzalı
          </label>
          <Btn v="primary" icon="plus" onClick={() => void handleAddNew()}>
            Ekle
          </Btn>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[160px] flex-1">
            <Icon
              name="search"
              className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Kayıtlarda ara..."
              className="w-full rounded-lg border-0 bg-white py-1 pl-8 pr-2.5 text-xs ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-blue-500 dark:bg-slate-900 dark:text-white dark:ring-slate-700"
            />
          </div>
          <label className="flex items-center gap-1.5 text-xs text-slate-500 cursor-pointer">
            <input
              type="checkbox"
              checked={allChecked}
              onChange={(e) =>
                setSelectedIds(
                  e.target.checked ? filteredRows.map((r) => r.id) : [],
                )}
              className="size-3.5 rounded border-slate-300 text-blue-600"
            />
            Tümünü seç
          </label>
          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {selectedIds.length} seçili:
              </span>
              <Btn
                v="success"
                icon="check"
                onClick={() => void handleBulkSign(true)}
              >
                İmzalı
              </Btn>
              <Btn onClick={() => void handleBulkSign(false)}>
                İmzalı Değil
              </Btn>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleBulkDelete()}
                className="rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-200 hover:bg-rose-100 disabled:opacity-50 cursor-pointer dark:bg-rose-950/50 dark:text-rose-300 dark:ring-rose-800/70"
              >
                Sil
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Kayıt satırları */}
      {filteredRows.length === 0 ? (
        <div className="py-5 text-center text-xs text-slate-500">
          Eşleşen `DATA_TeminBelge` kaydı yok.
        </div>
      ) : (
        <div className="space-y-1.5">
          {filteredRows.map((row) => {
            const d = getDraft(row);
            const dirty = isDirty(row);
            const matched = matchStandardDoc(d.belge_adi, standardDocs);
            return (
              <div
                key={row.id}
                className={`rounded-xl border p-2 transition-colors ${
                  dirty
                    ? "border-blue-300 bg-blue-50/40 dark:border-blue-700 dark:bg-blue-950/20"
                    : "border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900/50"
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(row.id)}
                    onChange={(e) =>
                      setSelectedIds((prev) =>
                        e.target.checked
                          ? [...prev, row.id]
                          : prev.filter((id) => id !== row.id),
                      )}
                    className="size-4 rounded border-slate-300 text-blue-600"
                  />
                  <span className="text-[10px] font-mono text-slate-400">
                    #{row.id}
                  </span>
                  <input
                    value={d.belge_adi}
                    onChange={(e) =>
                      setDraftField(row, "belge_adi", e.target.value)}
                    className="min-w-[160px] flex-1 rounded-md border-0 bg-white px-2 py-1 text-xs font-medium ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-blue-500 dark:bg-slate-950 dark:text-white dark:ring-slate-700"
                  />
                  <select
                    value={d.durum}
                    onChange={(e) =>
                      setDraftField(row, "durum", e.target.value)}
                    className="rounded-md border-0 bg-white px-2 py-1 text-xs ring-1 ring-inset ring-slate-200 focus:ring-2 focus:ring-blue-500 dark:bg-slate-950 dark:text-white dark:ring-slate-700"
                  >
                    {DURUM_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftField(row, "is_signed", d.is_signed ? 0 : 1)}
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold ring-1 ring-inset cursor-pointer ${
                      d.is_signed
                        ? "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800"
                        : "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800"
                    }`}
                  >
                    {d.is_signed ? "İmzalı" : "İmzalı Değil"}
                  </button>
                  <button
                    type="button"
                    disabled={!dirty || busy}
                    onClick={() => void handleSaveRow(row)}
                    className="rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-700 dark:disabled:text-slate-500 cursor-pointer"
                  >
                    Kaydet
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onDelete(row.id)}
                    title="Kaydı sil (Üretilmedi olur)"
                    className="grid size-7 place-items-center rounded-md text-slate-400 ring-1 ring-inset ring-slate-200 hover:bg-rose-50 hover:text-rose-600 hover:ring-rose-200 dark:ring-slate-700 dark:hover:bg-rose-950/50 dark:hover:text-rose-300 cursor-pointer"
                  >
                    <Icon name="x" className="size-3.5" />
                  </button>
                </div>
                <div className="mt-1 pl-6 text-[10px]">
                  {matched ? (
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                      Eşleşme: {matched.n} (Aşama {matched.s})
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                      Standart listeyle eşleşmiyor
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Kaydı olmayan standart belgeler */}
      {missingStandardDocs.length > 0 && (
        <div className="mt-3 border-t border-slate-100 pt-2.5 dark:border-slate-700">
          <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Kaydı Olmayan Standart Belgeler ({missingStandardDocs.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {missingStandardDocs.map((d) => (
              <button
                key={d.id}
                type="button"
                disabled={busy}
                onClick={() => void onCreate(d.n, false)}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-blue-50 hover:text-blue-700 hover:ring-blue-200 disabled:opacity-50 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700 dark:hover:bg-blue-950/50 dark:hover:text-blue-300 cursor-pointer"
              >
                <Icon name="plus" className="size-3" />
                {d.n}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
