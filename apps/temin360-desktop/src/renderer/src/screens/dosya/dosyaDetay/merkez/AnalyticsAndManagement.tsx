import {
  type Doc,
  type DosyaViewModel,
  type Durum,
  type Firm,
  FLOW,
  fmt,
  type ReqKey,
  type Requirement,
  type Todo,
} from "./types";
import { Btn, Card, Field, Icon, INPUT } from "./uiPrimitives";

export function AnalyticsPanel(
  { firms, ym, docs, req, win, onOpenStage, onOpenDoc }: {
    firms: Firm[];
    ym: number;
    docs: Doc[];
    req: Record<ReqKey, Requirement>;
    win: number;
    onOpenStage?: (stageNo: number) => void;
    onOpenDoc?: (docName: string) => void;
  },
) {
  const blocked = (d: Doc) => !!d.req && !req[d.req].ok;
  const signed = docs.filter((d) => d.st === 3 && !blocked(d)).length;
  const mid =
    docs.filter((d) => (d.st === 1 || d.st === 2) && !blocked(d)).length;
  const wait = docs.filter(blocked).length;
  const max = Math.max(1, ym, ...firms.map((f) => f.t));
  const w = firms[win] ?? firms[0] ?? null;
  const hasSavings = w !== null && ym > 0 && w.t > 0;
  const pct = hasSavings ? ((ym - w.t) / ym) * 100 : 0;
  const totalDocs = docs.length || 1;

  const Bar = (
    { label, value, cls }: { label: string; value: number; cls: string },
  ) => (
    <div className="grid grid-cols-[minmax(0,72px)_minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,84px)_minmax(0,1fr)_auto] items-center gap-2 text-xs">
      <span className="truncate text-slate-600 dark:text-slate-300">
        {label}
      </span>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
        <i
          className={`block h-full rounded-full transition-all ${cls}`}
          style={{ width: `${(value / max) * 100}%` }}
        />
      </div>
      <b className="w-20 text-right font-semibold sm:w-24 tabular-nums">
        {fmt(value)}
      </b>
    </div>
  );

  const kpis: [string | number, string, string, string][] = [
    [
      `${signed}/${docs.length}`,
      "İmzalı",
      "text-emerald-700 dark:text-emerald-300",
      "bg-emerald-50 ring-emerald-200 dark:bg-emerald-950/40 dark:ring-emerald-900",
    ],
    [
      mid,
      "İmzalı Değil",
      "text-amber-700 dark:text-amber-300",
      "bg-amber-50 ring-amber-200 dark:bg-amber-950/40 dark:ring-amber-900",
    ],
    [
      wait,
      "Ön koşul bekliyor",
      wait ? "text-rose-700 dark:text-rose-300" : "text-slate-400",
      wait
        ? "bg-rose-50 ring-rose-200 dark:bg-rose-950/40 dark:ring-rose-900"
        : "bg-slate-50 ring-slate-200 dark:bg-slate-900/40 dark:ring-slate-700",
    ],
  ];

  const legend: [(typeof FLOW)[number], number][] = [
    [FLOW[3], signed],
    [FLOW[1], mid],
    [FLOW[0], docs.filter((d) => d.st === 0 && !blocked(d)).length],
  ];

  return (
    <Card
      title="Analiz"
      aside={
        <div className="flex flex-wrap items-center gap-1.5">
          {onOpenDoc && (
            <Btn
              v="ghost"
              icon="file"
              onClick={() => onOpenDoc("Piyasa Fiyat Tutanağı")}
              title="Piyasa Fiyat Tutanağını aç"
            >
              Fiyat Tutanağı
            </Btn>
          )}
          <span className="tabular-nums">{docs.length} belge</span>
        </div>
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <div className="relative size-24 shrink-0">
          <svg
            viewBox="0 0 88 88"
            className="size-full -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="44"
              cy="44"
              r="36"
              fill="none"
              strokeWidth="9"
              className="stroke-slate-100 dark:stroke-slate-700"
            />
            <circle
              cx="44"
              cy="44"
              r="36"
              fill="none"
              strokeWidth="9"
              strokeLinecap="round"
              className="stroke-emerald-500 transition-all"
              strokeDasharray={`${(signed / totalDocs) * 226.2} 226.2`}
            />
          </svg>
          <div className="absolute inset-0 grid place-items-center text-center">
            <div>
              <div className="text-xl font-bold tabular-nums">
                %{Math.round((signed / totalDocs) * 100)}
              </div>
              <div className="text-[10px] text-slate-500">imzalı</div>
            </div>
          </div>
        </div>
        <div className="space-y-1.5 text-xs">
          {legend.map(([f, n]) => (
            <div key={f.label} className="flex items-center gap-2">
              <i className={`size-2 rounded-full ${f.dot}`} />
              <span className="text-slate-600 dark:text-slate-300">
                {f.label}
              </span>
              <b className="ml-auto pl-4 tabular-nums">{n}</b>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {kpis.map(([v, l, c, bg]) => (
          <div
            key={l}
            className={`rounded-xl px-2 py-2.5 text-center ring-1 ${bg}`}
          >
            <div className={`text-lg font-bold tabular-nums ${c}`}>{v}</div>
            <div className="text-[11px] leading-tight text-slate-500 dark:text-slate-400">
              {l}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold text-slate-900 dark:text-white">
            Yaklaşık maliyet ve teklifler
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {onOpenDoc && (
              <Btn
                v="ghost"
                icon="file"
                onClick={() => onOpenDoc("Yaklaşık Maliyet Cetveli")}
                title="Yaklaşık Maliyet Cetvelini aç"
              >
                Maliyet Cetveli
              </Btn>
            )}
            {onOpenStage && (
              <Btn
                v="default"
                icon="external"
                onClick={() => onOpenStage(2)}
                title="Piyasa fiyat araştırması ve firma tekliflerini yönet"
              >
                Fiyat &amp; Firmaları Yönet
              </Btn>
            )}
          </div>
        </div>
        <Bar label="Yaklaşık" value={ym} cls="bg-amber-400" />
        {firms.map((f, i) => (
          <Bar
            key={f.v + i}
            label={f.n.split(" ").slice(0, 2).join(" ")}
            value={f.t}
            cls={i === win
              ? "bg-emerald-500"
              : "bg-slate-300 dark:bg-slate-500"}
          />
        ))}
      </div>

      <div className="mt-4 flex items-center gap-3 rounded-lg bg-emerald-50 px-3 py-2.5 ring-1 ring-emerald-200 dark:bg-emerald-950/40 dark:ring-emerald-900">
        <Icon name="trend" className="size-5 text-emerald-600" />
        <div className="text-xs text-slate-600 dark:text-slate-300">
          Tasarruf
          <div className="text-base font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
            {hasSavings && w
              ? (
                <>
                  %{pct.toFixed(1).replace(".", ",")}{" "}
                  <span className="text-xs font-medium">· {fmt(ym - w.t)}</span>
                </>
              )
              : (
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Teklif bekleniyor
                </span>
              )}
          </div>
        </div>
      </div>
    </Card>
  );
}

export interface ManagementProps {
  docs: Doc[];
  req: Record<ReqKey, Requirement>;
  onFix: (k: ReqKey) => void;
  todo: Todo[];
  setTodo: (t: Todo[]) => void;
  vm: DosyaViewModel;
  patch: (p: Partial<DosyaViewModel>) => void;
  onKaydet: () => void;
  onAksiyon?: (id: string) => void;
  onOpenDoc?: (docName: string) => void;
}

export function ManagementPanel(
  {
    docs,
    req,
    onFix,
    todo,
    setTodo,
    vm,
    patch,
    onKaydet,
    onAksiyon,
    onOpenDoc,
  }: ManagementProps,
) {
  const missing = (Object.entries(req) as [ReqKey, Requirement][]).filter((
    [, r],
  ) => !r.ok);
  const done = todo.filter((t) => t.done).length;

  return (
    <Card
      title="Yönetim"
      aside={
        <div className="flex flex-wrap items-center gap-1.5">
          {onAksiyon && (
            <Btn
              v="ghost"
              icon="layers"
              onClick={() => onAksiyon("evrak-akisi")}
              title="Evrak Akışı & Belge İnceleme ekranını aç"
            >
              Evrak Akışı
            </Btn>
          )}
          {onOpenDoc && (
            <Btn
              v="ghost"
              icon="file"
              onClick={() => onOpenDoc("Doğrudan Temin Onay Belgesi")}
              title="Doğrudan Temin Onay Belgesini aç"
            >
              Onay Belgesi
            </Btn>
          )}
          {onAksiyon && (
            <Btn
              v="default"
              icon="external"
              onClick={() => onAksiyon("duzenle")}
              title="Dosya bilgilerini düzenle"
            >
              Düzenle
            </Btn>
          )}
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
        <Field label="Durum">
          <select
            className={INPUT}
            value={vm.durum}
            onChange={(e) => patch({ durum: e.target.value as Durum })}
          >
            <option value="devam">Devam ediyor</option>
            <option value="tamamlandi">Tamamlandı</option>
          </select>
        </Field>
        <Field label="Açılış">
          <input
            type="date"
            className={INPUT}
            value={vm.tarihler.acilis}
            onChange={(e) =>
              patch({ tarihler: { ...vm.tarihler, acilis: e.target.value } })}
          />
        </Field>
        <Field label="Son teklif">
          <input
            type="date"
            className={INPUT}
            value={vm.tarihler.sonTeklif}
            onChange={(e) =>
              patch({
                tarihler: { ...vm.tarihler, sonTeklif: e.target.value },
              })}
          />
        </Field>
        <Field label="Teslim">
          <input
            type="date"
            className={INPUT}
            value={vm.tarihler.teslim}
            onChange={(e) =>
              patch({ tarihler: { ...vm.tarihler, teslim: e.target.value } })}
          />
        </Field>
      </div>
      <div className="mt-3">
        <Btn v="primary" onClick={onKaydet}>Kaydet</Btn>
      </div>

      {missing.length > 0 && (
        <>
          <div className="mt-4 text-xs font-semibold text-slate-900 dark:text-white">
            Eksikler
          </div>
          <div className="mt-2 space-y-2">
            {missing.map(([k, r]) => (
              <div
                key={k}
                className="flex items-center gap-3 rounded-lg px-3 py-2 ring-1 ring-slate-200 dark:ring-slate-700"
              >
                <Icon
                  name={r.optional ? "info" : "alert"}
                  className={`size-4 ${
                    r.optional ? "text-blue-500" : "text-amber-500"
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium">{r.t}</div>
                  <div className="text-[11px] text-slate-500">
                    {r.why}
                    {((n: number) => (n ? ` · ${n} belgeyi engelliyor` : ""))(
                      docs.filter((d) => d.req === k && d.st === 0).length,
                    )}
                  </div>
                </div>
                <Btn onClick={() => onFix(k)}>
                  {r.optional ? "Seç" : "Düzelt"}
                </Btn>
              </div>
            ))}
          </div>
        </>
      )}

      {todo.length > 0 && (
        <>
          <div className="mt-4 flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-white">
            Yapılacaklar{" "}
            <span className="font-medium tabular-nums text-slate-500">
              {done}/{todo.length}
            </span>
          </div>
          <ul className="mt-1">
            {todo.map((t, i) => (
              <li key={t.t}>
                <label className="flex cursor-pointer items-center gap-2.5 py-1 text-xs">
                  <input
                    type="checkbox"
                    checked={t.done}
                    className="size-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    onChange={() =>
                      setTodo(
                        todo.map((x, j) => (j === i ? { ...x, done: !x.done } : x)),
                      )}
                  />
                  <span className={t.done ? "text-slate-400 line-through" : ""}>
                    {t.t}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
