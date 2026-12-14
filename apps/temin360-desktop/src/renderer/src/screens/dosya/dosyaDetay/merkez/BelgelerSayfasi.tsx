import { type ReactNode, useState } from "react";
import {
  type Doc,
  type DocStatus,
  type DosyaViewModel,
  FLOW,
  fmt,
  type ReqKey,
  type Requirement,
  SABLONLAR,
  STAGE_C,
} from "./types";
import { Badge, Btn, Card, Field, Icon, INPUT } from "./uiPrimitives";

export interface BelgelerProps {
  vm: DosyaViewModel;
  docs: Doc[];
  req: Record<ReqKey, Requirement>;
  onAdvance: (id: number) => void;
  onSetStatus: (id: number, nextSt: DocStatus) => void;
  onFix: (k: ReqKey) => void;
  onEkle: (s: number, n: string) => void;
  onAc: (d: Doc) => void;
  onYazdir: (d: Doc) => void;
  onUploadSigned?: () => void;
  renderBelgeOnizleme?: (d: Doc) => ReactNode;
}

export function BelgelerSayfasi(
  {
    vm,
    docs,
    req,
    onSetStatus,
    onFix,
    onEkle,
    onAc,
    onYazdir,
    onUploadSigned,
    renderBelgeOnizleme,
  }: BelgelerProps,
) {
  const [acik, setAcik] = useState<number | null>(null);
  const [q, setQ] = useState("");
  const [yeni, setYeni] = useState(false);
  const [ys, setYs] = useState(1);
  const [yn, setYn] = useState(SABLONLAR[1][0]);

  const blocked = (d: Doc) => !!d.req && !req[d.req].ok;
  const sec = docs.find((d) => d.id === acik) ?? null;
  const norm = (t: string) => t.toLocaleLowerCase("tr");
  const rows = docs.filter((d) => norm(d.n).includes(norm(q.trim())));
  const kazanan = vm.firmalar[vm.kazananIndex];
  const tarih = (iso: string) => iso.split("-").reverse().join(".");

  return (
    <div className="grid grid-cols-1 items-start gap-3 md:grid-cols-[340px_1fr]">
      <Card
        title="Belgeler"
        className={sec ? "hidden md:block" : ""}
        aside={
          <Btn v="primary" icon="plus" onClick={() => setYeni(!yeni)}>
            Yeni belge
          </Btn>
        }
      >
        {yeni && (
          <div className="mb-3 space-y-2 rounded-lg bg-slate-50 p-3 ring-1 ring-slate-200 dark:bg-slate-900/50 dark:ring-slate-700">
            <Field label="Aşama">
              <select
                className={INPUT}
                value={ys}
                onChange={(e) => {
                  const n = +e.target.value;
                  setYs(n);
                  setYn(SABLONLAR[n]?.[0] ?? "");
                }}
              >
                {vm.asamalar.map((a, i) => (
                  <option key={a.n} value={i + 1}>{i + 1}. {a.short}</option>
                ))}
              </select>
            </Field>
            <Field label="Belge türü">
              <select
                className={INPUT}
                value={yn}
                onChange={(e) => setYn(e.target.value)}
              >
                {(SABLONLAR[ys] ?? []).map((n) => <option key={n}>{n}</option>)}
              </select>
            </Field>
            <div className="flex gap-2">
              <Btn
                v="primary"
                onClick={() => {
                  if (yn) {
                    onEkle(ys, yn);
                    setYeni(false);
                  }
                }}
              >
                Ekle
              </Btn>
              <Btn onClick={() => setYeni(false)}>Vazgeç</Btn>
            </div>
          </div>
        )}

        <div className="relative mb-2">
          <Icon
            name="search"
            className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400"
          />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Belge ara…"
            aria-label="Belge ara"
            className="block w-full rounded-lg border-0 bg-white py-1.5 pl-8 pr-2.5 text-base ring-1 ring-inset ring-slate-300 placeholder:text-slate-400 focus:ring-2 focus:ring-blue-500 dark:bg-slate-900 dark:ring-slate-600 sm:text-sm"
          />
        </div>

        {rows.length === 0 && (
          <p className="py-6 text-center text-xs text-slate-500">
            Belge bulunamadı.
          </p>
        )}

        {vm.asamalar.map((a, i) => {
          const g = rows.filter((d) => d.s === i + 1);
          if (!g.length) return null;
          return (
            <div key={a.n} className="mt-2">
              <div className="flex items-center gap-2 py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <i
                  className={`size-2 rounded-full ${
                    STAGE_C[i % STAGE_C.length].bar
                  }`}
                />
                {i + 1}. {a.n}
              </div>
              <ul className="space-y-1">
                {g.map((d) => {
                  const f = FLOW[d.st];
                  const b = blocked(d);
                  return (
                    <li key={d.id}>
                      <button
                        type="button"
                        onClick={() => setAcik(d.id)}
                        aria-current={acik === d.id}
                        className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors cursor-pointer ${
                          acik === d.id
                            ? "bg-blue-50 ring-1 ring-blue-300 dark:bg-blue-950/40 dark:ring-blue-800"
                            : "hover:bg-slate-50 dark:hover:bg-slate-700/40"
                        }`}
                      >
                        <Icon
                          name={b ? "alert" : f.icon}
                          className={`size-4 ${
                            b ? "text-rose-500" : "text-slate-400"
                          }`}
                        />
                        <span className="min-w-0 flex-1 truncate text-sm font-medium">
                          {d.n}
                        </span>
                        {b
                          ? (
                            <Badge cls="bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-900">
                              Eksik
                            </Badge>
                          )
                          : <Badge cls={f.badge} dot={f.dot}>{f.label}</Badge>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </Card>

      <div className={sec ? "" : "hidden md:block"}>
        {!sec
          ? (
            <Card>
              <p className="py-16 text-center text-sm text-slate-500">
                Önizlemek için soldan bir belge seç.
              </p>
            </Card>
          )
          : (
            <Card
              title={sec.n}
              aside={
                <Btn
                  v="ghost"
                  onClick={() => setAcik(null)}
                  className="md:hidden"
                >
                  ← Belgeler
                </Btn>
              }
            >
              <div className="mb-4 space-y-2.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/60">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1 rounded-lg bg-white p-1 ring-1 ring-slate-200 dark:bg-slate-950 dark:ring-slate-800">
                    {([0, 1, 3] as DocStatus[]).map((stepSt) => {
                      const step = FLOW[stepSt];
                      const isCurrent = stepSt === 1
                        ? (sec.st === 1 || sec.st === 2)
                        : sec.st === stepSt;
                      const disabled = blocked(sec) && stepSt > 0;
                      return (
                        <button
                          key={step.label}
                          type="button"
                          disabled={disabled}
                          onClick={() => onSetStatus(sec.id, stepSt)}
                          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
                            isCurrent
                              ? "bg-slate-900 text-white shadow-xs dark:bg-white dark:text-slate-900"
                              : "text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                          }`}
                          title={disabled
                            ? `Ön koşul eksik: ${req[sec.req!].t}`
                            : `Durumu "${step.label}" yap`}
                        >
                          <span
                            className={`size-1.5 rounded-full ${
                              isCurrent ? "bg-current" : step.dot
                            }`}
                          />
                          <span>{step.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {blocked(sec)
                      ? (
                        <>
                          <Badge cls="bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-900">
                            Eksik: {req[sec.req!].t}
                          </Badge>
                          <Btn v="primary" onClick={() => onFix(sec.req!)}>
                            Düzelt
                          </Btn>
                        </>
                      )
                      : (
                        <>
                          {onUploadSigned && (
                            <Btn
                              v="default"
                              icon="upload"
                              onClick={onUploadSigned}
                            >
                              İmzalı Dosya Yükle
                            </Btn>
                          )}
                          <Btn
                            v={sec.st === 3 ? "success" : "default"}
                            icon="check"
                            onClick={() =>
                              onSetStatus(sec.id, sec.st === 3 ? 1 : 3)}
                          >
                            {sec.st === 3 ? "İmzalı" : "İmzalı Değil"}
                          </Btn>
                        </>
                      )}
                    <Btn icon="printer" onClick={() => onYazdir(sec)}>
                      Yazdır
                    </Btn>
                    <Btn v="ghost" icon="external" onClick={() => onAc(sec)}>
                      Aç
                    </Btn>
                  </div>
                </div>
              </div>

              {renderBelgeOnizleme
                ? renderBelgeOnizleme(sec)
                : (
                  <div className="relative mx-auto max-w-[640px] rounded-md bg-white p-8 text-slate-800 shadow-lg ring-1 ring-slate-300">
                    <div className="text-center text-xs font-semibold uppercase tracking-wide">
                      T.C. · {vm.birim}
                    </div>
                    <div className="mt-1 text-center text-base font-bold uppercase">
                      {sec.n}
                    </div>
                    <table className="mt-5 w-full border-collapse text-xs">
                      <tbody>
                        {[
                          ["Dosya No", vm.dosyaNo],
                          ["İşin Adı", vm.baslik],
                          ["Tür / Birim", `${vm.tur} · ${vm.birim}`],
                          ["Yaklaşık Maliyet", fmt(vm.yaklasikMaliyet)],
                          ["Kazanan Firma", kazanan?.n ?? "—"],
                          ["Tarih", tarih(vm.tarihler.acilis)],
                        ].map(([k, v]) => (
                          <tr key={k}>
                            <td className="w-36 border border-slate-400 bg-slate-50 p-1.5 font-semibold">
                              {k}
                            </td>
                            <td className="border border-slate-400 p-1.5">
                              {v}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
            </Card>
          )}
      </div>
    </div>
  );
}
