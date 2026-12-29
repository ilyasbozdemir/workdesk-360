import { Fragment, useState } from "react";
import {
  type Doc,
  FLOW,
  type ReqKey,
  type Requirement,
  type Stage,
  STAGE_C,
} from "./types";
import { Badge, Btn, Card, Icon } from "./uiPrimitives";

export interface DocumentListProps {
  stages: Stage[];
  docs: Doc[];
  req: Record<ReqKey, Requirement>;
  sel: number;
  all: boolean;
  setAll: (v: boolean) => void;
  onAdvance: (id: number) => void;
  onSetStatus?: (id: number, nextSt: 0 | 1 | 2 | 3) => void;
  onFix: (k: ReqKey) => void;
  onPack: () => void;
  onOpen: (d: Doc) => void;
  onUploadSigned?: () => void;
  onManageDb?: () => void;
  picked: number[];
  setPicked: (ids: number[]) => void;
  onBulk: () => void;
  onPrint: () => void;
}

export function DocumentList(
  {
    stages,
    docs,
    req,
    sel,
    all,
    setAll,
    onAdvance,
    onSetStatus,
    onFix,
    onPack,
    onOpen,
    onUploadSigned,
    onManageDb,
    picked,
    setPicked,
    onBulk,
    onPrint,
  }: DocumentListProps,
) {
  const [q, setQ] = useState("");
  const [flt, setFlt] = useState<string>("all");

  const blocked = (d: Doc) => !!d.req && !req[d.req].ok;
  const scoped = all ? docs : docs.filter((d) => d.s === sel);
  const norm = (t: string) => t.toLocaleLowerCase("tr");
  const rows = scoped.filter((d) => {
    if (q.trim() && !norm(d.n).includes(norm(q.trim()))) return false;
    if (flt === "blocked") return blocked(d);
    if (flt === "all") return true;
    if (flt === "unsigned") return !blocked(d) && (d.st === 1 || d.st === 2);
    return !blocked(d) && d.st === Number(flt);
  });

  const blockedCount = scoped.filter(blocked).length;
  const chips: [string, string, number][] = [
    ["all", "Tümü", scoped.length],
    ...(blockedCount > 0
      ? ([["blocked", "Eksik", blockedCount]] as [string, string, number][])
      : []),
    ["0", "Üretilmedi", scoped.filter((d) => !blocked(d) && d.st === 0).length],
    [
      "unsigned",
      "İmzalı Değil",
      scoped.filter((d) => !blocked(d) && (d.st === 1 || d.st === 2)).length,
    ],
    ["3", "İmzalı", scoped.filter((d) => !blocked(d) && d.st === 3).length],
  ];

  const allPicked = rows.length > 0 && rows.every((d) => picked.includes(d.id));

  const action = (d: Doc) => {
    if (blocked(d)) {
      return <Btn v="primary" onClick={() => onFix(d.req!)}>Düzelt</Btn>;
    }
    const isSigned = d.st === 3;
    const toggleSign = () => {
      if (onSetStatus) {
        onSetStatus(d.id, isSigned ? 1 : 3);
      } else {
        onAdvance(d.id);
      }
    };
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {d.st === 0
          ? (
            <Btn
              v="primary"
              onClick={() => {
                if (onSetStatus) onSetStatus(d.id, 1);
                else onAdvance(d.id);
                onOpen(d);
              }}
            >
              Oluştur
            </Btn>
          )
          : <Btn v="ghost" icon="external" onClick={() => onOpen(d)}>Aç</Btn>}
        {onUploadSigned && (
          <Btn
            v="default"
            icon="upload"
            onClick={onUploadSigned}
            title="İmzalı dosya (PDF / tarama) yükle"
          >
            Dosya Yükle
          </Btn>
        )}
        <button
          type="button"
          role="switch"
          aria-checked={isSigned}
          onClick={toggleSign}
          title={isSigned
            ? "İmzalı olarak işaretli — değiştirmek için tıklayın"
            : "İmzalı değil — imzalı olarak işaretlemek için tıklayın"}
          className={`inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-semibold ring-1 ring-inset transition-colors cursor-pointer ${
            isSigned
              ? "bg-emerald-50 text-emerald-700 ring-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800/70"
              : "bg-slate-50 text-slate-600 ring-slate-200 hover:bg-slate-100 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700"
          }`}
        >
          <span
            className={`relative inline-flex h-3.5 w-6 shrink-0 items-center rounded-full transition-colors ${
              isSigned ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-600"
            }`}
          >
            <span
              className={`inline-block size-2.5 rounded-full bg-white shadow-xs transition-transform ${
                isSigned ? "translate-x-3" : "translate-x-0.5"
              }`}
            />
          </span>
          <span>{isSigned ? "İmzalı" : "İmzalı Değil"}</span>
        </button>
        {d.st !== 0 && onSetStatus && (
          <button
            type="button"
            onClick={() => onSetStatus(d.id, 0)}
            title="Kaydı kaldır ve Üretilmedi durumuna sıfırla"
            aria-label={`${d.n} kaydını Üretilmedi durumuna sıfırla`}
            className="inline-flex size-7 items-center justify-center rounded-lg text-slate-400 ring-1 ring-inset ring-slate-200 transition-colors hover:bg-rose-50 hover:text-rose-600 hover:ring-rose-200 dark:ring-slate-700 dark:hover:bg-rose-950/50 dark:hover:text-rose-300 dark:hover:ring-rose-800/70 cursor-pointer"
          >
            <Icon name="x" className="size-3.5" />
          </button>
        )}
      </div>
    );
  };

  const totalSigned = docs.filter((d) => d.st === 3).length;
  const signedPct = docs.length > 0 ? Math.round((totalSigned / docs.length) * 100) : 0;
  const scopes: [boolean, string][] = [[false, `Aşama ${sel}`], [true, "Tümü"]];

  return (
    <Card
      title="Belgeler & İmza Takibi"
      aside={
        <div className="flex flex-wrap items-center gap-1.5">
          {onManageDb && (
            <Btn
              v="default"
              icon="file"
              onClick={onManageDb}
              title="DATA_TeminBelge kayıtlarını görüntüle, düzenle veya sil"
            >
              Kayıtları Yönet
            </Btn>
          )}
          {onUploadSigned && (
            <Btn v="default" icon="upload" onClick={onUploadSigned}>
              İmzalı Yükle
            </Btn>
          )}
          <div
            className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-900"
            role="group"
            aria-label="Kapsam"
          >
            {scopes.map(([v, l]) => (
              <button
                key={l}
                type="button"
                onClick={() => setAll(v)}
                aria-pressed={all === v}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                  all === v
                    ? "bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white"
                    : "text-slate-500"
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      }
    >
      <div className="mb-3 space-y-2.5">
        {/* Kompakt imza tamamlama çubuğu */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-slate-500 dark:text-slate-400">
              Genel imza durumu
            </span>
            <span className="font-bold tabular-nums text-slate-700 dark:text-slate-200">
              {totalSigned}/{docs.length} İmzalı (%{signedPct})
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
              style={{ width: `${signedPct}%` }}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 sm:flex-nowrap">
          <div className="relative min-w-[180px] flex-1">
            <Icon
              name="search"
              className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400"
            />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Belge ara…"
              aria-label="Belge ara"
              className="block w-full rounded-lg border-0 bg-white py-1.5 pl-8 pr-2.5 text-base sm:text-sm ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 dark:bg-slate-900 dark:ring-slate-600"
            />
          </div>
          <label className="flex shrink-0 cursor-pointer items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <input
              type="checkbox"
              checked={allPicked}
              className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              onChange={(e) =>
                setPicked(
                  e.target.checked
                    ? [...new Set([...picked, ...rows.map((d) => d.id)])]
                    : picked.filter((id) => !rows.some((d) => d.id === id)),
                )}
            />
            Görünenleri seç
          </label>
        </div>

        <div
          className="flex flex-wrap gap-1.5"
          role="group"
          aria-label="Durum filtresi"
        >
          {chips.map(([k, l, n]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFlt(k)}
              aria-pressed={flt === k}
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset transition-colors cursor-pointer ${
                flt === k
                  ? "bg-slate-900 text-white ring-slate-900 dark:bg-white dark:text-slate-900 dark:ring-white"
                  : "bg-slate-50 text-slate-600 ring-slate-200 hover:bg-slate-100 dark:bg-slate-900/60 dark:text-slate-300 dark:ring-slate-700"
              }`}
            >
              {l} <span className="tabular-nums opacity-75">{n}</span>
            </button>
          ))}
        </div>
      </div>

      <ul className="-my-1 divide-y divide-slate-100 dark:divide-slate-700">
        {rows.length === 0 && (
          <li className="py-6 text-center text-xs text-slate-500">
            Eşleşen belge yok.
          </li>
        )}
        {rows.map((d, idx) => {
          const f = FLOW[d.st];
          const b = blocked(d);
          const showHead = all && (idx === 0 || rows[idx - 1].s !== d.s);
          const stageColor = STAGE_C[(d.s - 1) % STAGE_C.length];
          return (
            <Fragment key={d.id}>
              {showHead && (
                <li className="-mx-3.5 flex items-center justify-between bg-slate-50 px-3.5 py-1.5 text-[11px] font-semibold text-slate-500 dark:bg-slate-900/60 dark:text-slate-400">
                  <span className="flex items-center gap-2">
                    <i className={`size-2 rounded-full ${stageColor.bar}`} />
                    {d.s}. {stages[d.s - 1]?.n}
                  </span>
                  <span className="tabular-nums">
                    {rows.filter((x) => x.s === d.s && x.st === 3).length}/
                    {rows.filter((x) => x.s === d.s).length}
                  </span>
                </li>
              )}
              <li className="-mx-3.5 grid grid-cols-1 gap-2 px-3.5 py-2.5 transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-700/30 sm:grid-cols-[1fr_auto] sm:items-center">
                <div className="flex min-w-0 items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={picked.includes(d.id)}
                    aria-label={`${d.n} seç`}
                    onChange={(e) =>
                      setPicked(
                        e.target.checked
                          ? [...picked, d.id]
                          : picked.filter((x) => x !== d.id),
                      )}
                    className="mt-2 size-4 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span
                    className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg ${
                      b
                        ? "bg-rose-50 text-rose-600 dark:bg-rose-950/60"
                        : f.badge.split(" ").slice(0, 2).join(" ")
                    }`}
                  >
                    <Icon name={b ? "alert" : f.icon} />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-900 dark:text-white">
                      {d.n}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      {b
                        ? (
                          <Badge cls="bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-900">
                            Eksik: harcama yetkilisi
                          </Badge>
                        )
                        : <Badge cls={f.badge} dot={f.dot}>{f.label}</Badge>}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 pl-[4rem] sm:justify-end sm:pl-0">
                  {action(d)}
                </div>
              </li>
            </Fragment>
          );
        })}
      </ul>

      {picked.length > 0 && (
        <div className="sticky bottom-14 z-10 mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-slate-900 px-3 py-2 text-xs text-white shadow-xl dark:bg-slate-100 dark:text-slate-900">
          <b className="tabular-nums">{picked.length} belge seçili</b>
          <span className="ml-auto flex flex-wrap gap-1.5">
            <Btn v="success" icon="check" onClick={onBulk}>
              Seçilenleri İmzalı Yap
            </Btn>
            <Btn icon="printer" onClick={onPrint}>Yazdır</Btn>
            <Btn onClick={() => setPicked([])}>Temizle</Btn>
          </span>
        </div>
      )}

      <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-700">
        <Btn
          v="primary"
          icon="layers"
          onClick={onPack}
          className="w-full sm:w-auto"
        >
          Aşama {sel} paketini üret
        </Btn>
      </div>
    </Card>
  );
}
