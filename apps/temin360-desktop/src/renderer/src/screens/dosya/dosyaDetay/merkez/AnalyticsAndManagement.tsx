import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  type Doc,
  type DosyaViewModel,
  type Durum,
  type Firm,
  FLOW,
  fmt,
  type ReqKey,
  type Requirement,
  type Stage,
  STAGE_C,
  type Todo,
} from "./types";
import { Btn, Card, Field, Icon, INPUT } from "./uiPrimitives";

export function AnalyticsPanel(
  { firms, ym, docs, req, win, stages, onOpenStage, onOpenDoc }: {
    firms: Firm[];
    ym: number;
    docs: Doc[];
    req: Record<ReqKey, Requirement>;
    win: number;
    stages?: Stage[];
    onOpenStage?: (stageNo: number) => void;
    onOpenDoc?: (docName: string) => void;
  },
) {
  const blocked = (d: Doc) => !!d.req && !req[d.req].ok;
  const signed = docs.filter((d) => d.st === 3 && !blocked(d)).length;
  const mid =
    docs.filter((d) => (d.st === 1 || d.st === 2) && !blocked(d)).length;
  const draftNone = docs.filter((d) => d.st === 0 && !blocked(d)).length;
  const wait = docs.filter(blocked).length;
  const max = Math.max(1, ym, ...firms.map((f) => f.t));
  const w = firms[win] ?? firms[0] ?? null;
  const hasSavings = w !== null && ym > 0 && w.t > 0;
  const pct = hasSavings ? ((ym - w.t) / ym) * 100 : 0;
  const diffAmount = hasSavings ? ym - w.t : 0;
  const totalDocs = docs.length || 1;
  const signedPct = Math.round((signed / totalDocs) * 100);

  const legend: [(typeof FLOW)[number], number, number][] = [
    [FLOW[3], signed, Math.round((signed / totalDocs) * 100)],
    [FLOW[1], mid, Math.round((mid / totalDocs) * 100)],
    [FLOW[0], draftNone, Math.round((draftNone / totalDocs) * 100)],
  ];

  const stageStats = (stages ?? []).map((st, idx) => {
    const no = idx + 1;
    const list = docs.filter((d) => d.s === no);
    const sDone = list.filter((d) => d.st === 3 && !blocked(d)).length;
    const sMid = list.filter((d) => (d.st === 1 || d.st === 2) && !blocked(d))
      .length;
    const sDraft = list.filter((d) => d.st === 0 && !blocked(d)).length;
    const sPct = list.length > 0 ? Math.round((sDone / list.length) * 100) : 0;
    return {
      no,
      name: `${no}. ${st.short}`,
      short: st.short,
      total: list.length,
      done: sDone,
      imzali: sDone,
      taslak: sMid,
      eksik: sDraft,
      pct: sPct,
      c: STAGE_C[idx % STAGE_C.length],
    };
  });

  const pieData = [
    { name: FLOW[3].label, value: signed, color: "#10b981" },
    { name: FLOW[1].label, value: mid, color: "#f59e0b" },
    { name: FLOW[0].label, value: draftNone, color: "#cbd5e1" },
    ...(wait > 0 ? [{ name: "Ön Koşul Bekleyen", value: wait, color: "#f43f5e" }] : []),
  ].filter((d) => d.value > 0);

  const firmChartData = firms.map((f, i) => ({
    name: f.n.length > 18 ? `${f.n.slice(0, 18)}…` : f.n,
    fullName: f.n,
    teklif: f.t,
    isWinner: i === win,
  }));

  return (
    <div className="space-y-3">
      {/* Üst KPI Şeridi */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/90 to-white p-3.5 shadow-xs dark:border-emerald-900/60 dark:from-emerald-950/40 dark:to-slate-800/90">
          <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
            <span>İmzalı Belgeler</span>
            <Icon name="check" className="size-4 opacity-80" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold tabular-nums text-emerald-800 dark:text-emerald-200">
              {signed}/{docs.length}
            </span>
            <span className="text-xs font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              %{signedPct}
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-emerald-100 dark:bg-emerald-950">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${signedPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/90 to-white p-3.5 shadow-xs dark:border-amber-900/60 dark:from-amber-950/40 dark:to-slate-800/90">
          <div className="flex items-center justify-between text-[11px] font-semibold text-amber-700 dark:text-amber-300">
            <span>İmza Bekleyen</span>
            <Icon name="file" className="size-4 opacity-80" />
          </div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-amber-800 dark:text-amber-200">
            {mid}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {draftNone} belge henüz üretilmedi
          </div>
        </div>

        <div
          className={`rounded-2xl border p-3.5 shadow-xs ${
            wait > 0
              ? "border-rose-200/80 bg-gradient-to-br from-rose-50/90 to-white dark:border-rose-900/60 dark:from-rose-950/40 dark:to-slate-800/90"
              : "border-slate-200/80 bg-white dark:border-slate-700/70 dark:bg-slate-800/90"
          }`}
        >
          <div
            className={`flex items-center justify-between text-[11px] font-semibold ${
              wait > 0
                ? "text-rose-700 dark:text-rose-300"
                : "text-slate-500 dark:text-slate-400"
            }`}
          >
            <span>Ön Koşul Bekleyen</span>
            <Icon name="alert" className="size-4 opacity-80" />
          </div>
          <div
            className={`mt-1.5 text-2xl font-bold tabular-nums ${
              wait > 0
                ? "text-rose-700 dark:text-rose-300"
                : "text-slate-700 dark:text-slate-200"
            }`}
          >
            {wait}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {wait > 0 ? "Eksik tanım tamamlanmalı" : "Tüm ön koşullar hazır"}
          </div>
        </div>

        <div className="rounded-2xl border border-blue-200/80 bg-gradient-to-br from-blue-50/90 to-white p-3.5 shadow-xs dark:border-blue-900/60 dark:from-blue-950/40 dark:to-slate-800/90">
          <div className="flex items-center justify-between text-[11px] font-semibold text-blue-700 dark:text-blue-300">
            <span>Tasarruf / Fark</span>
            <Icon name="trend" className="size-4 opacity-80" />
          </div>
          {hasSavings && w
            ? (
              <>
                <div
                  className={`mt-1.5 text-2xl font-bold tabular-nums ${
                    diffAmount >= 0
                      ? "text-emerald-700 dark:text-emerald-300"
                      : "text-rose-700 dark:text-rose-300"
                  }`}
                >
                  %{pct.toFixed(1).replace(".", ",")}
                </div>
                <div className="mt-1 truncate text-[11px] font-medium tabular-nums text-slate-600 dark:text-slate-300">
                  {diffAmount >= 0 ? "+" : ""}
                  {fmt(diffAmount)} ({w.n.split(" ").slice(0, 2).join(" ")})
                </div>
              </>
            )
            : (
              <>
                <div className="mt-1.5 text-lg font-bold text-slate-400">
                  —
                </div>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  Teklif verisi bekleniyor
                </div>
              </>
            )}
        </div>
      </div>

      {/* Ana 2 Sütun Analitik Alanı */}
      <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-12">
        {/* Sol: Belge & İmza Dağılımı + Aşama Bazlı İlerleme */}
        <Card
          title="Belge & İmza Dağılımı"
          className="lg:col-span-5"
          aside={
            <span className="font-semibold tabular-nums">
              {docs.length} toplam belge
            </span>
          }
        >
          <div className="mb-5 flex flex-wrap items-center gap-5">
            <div className="relative size-32 shrink-0 min-w-0">
              <ResponsiveContainer width="100%" height={128} minWidth={0} initialDimension={{ width: 128, height: 128 }}>
                <PieChart>
                  <Pie
                    data={pieData.length > 0
                      ? pieData
                      : [{ name: "Belge Yok", value: 1, color: "#e2e8f0" }]}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={38}
                    outerRadius={54}
                    paddingAngle={2}
                    strokeWidth={0}
                  >
                    {(pieData.length > 0
                      ? pieData
                      : [{ name: "Belge Yok", value: 1, color: "#e2e8f0" }]).map(
                        (entry) => <Cell key={entry.name} fill={entry.color} />,
                      )}
                  </Pie>
                  <Tooltip
                    formatter={(value, name) => [`${value} belge`, name]}
                    contentStyle={{
                      borderRadius: "10px",
                      border: "1px solid #e2e8f0",
                      fontSize: "11px",
                      fontWeight: 600,
                      padding: "6px 10px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <div>
                  <div className="text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                    %{signedPct}
                  </div>
                  <div className="text-[10px] font-medium text-slate-500">
                    imzalı
                  </div>
                </div>
              </div>
            </div>
            <div className="min-w-[140px] flex-1 space-y-2.5 text-xs">
              {legend.map(([f, n, p]) => (
                <div key={f.label} className="space-y-1">
                  <div className="flex items-center gap-2">
                    <i className={`size-2 rounded-full ${f.dot}`} />
                    <span className="text-slate-600 dark:text-slate-300">
                      {f.label}
                    </span>
                    <b className="ml-auto tabular-nums text-slate-900 dark:text-white">
                      {n}
                    </b>
                    <span className="w-8 text-right text-[11px] tabular-nums text-slate-400">
                      %{p}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-700">
                    <div
                      className={`h-full rounded-full ${f.dot}`}
                      style={{ width: `${p}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {stageStats.length > 0 && (
            <div className="space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-700/70">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Aşama Bazlı İlerleme
              </div>
              <div className="h-44 w-full min-w-0">
                <ResponsiveContainer width="100%" height={176} minWidth={0} initialDimension={{ width: 400, height: 176 }}>
                  <BarChart
                    data={stageStats}
                    layout="vertical"
                    margin={{ top: 4, right: 12, left: 4, bottom: 4 }}
                    barSize={16}
                    onClick={(state) => {
                      const found = stageStats.find(
                        (s) => s.name === state?.activeLabel,
                      );
                      if (found) onOpenStage?.(found.no);
                    }}
                  >
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fontSize: 10, fill: "#64748b" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={86}
                      tick={{ fontSize: 11, fontWeight: 600, fill: "#475569" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: "rgba(148, 163, 184, 0.12)" }}
                      contentStyle={{
                        borderRadius: "10px",
                        border: "1px solid #e2e8f0",
                        fontSize: "11px",
                        fontWeight: 600,
                        padding: "6px 10px",
                      }}
                    />
                    <Bar
                      dataKey="imzali"
                      name="İmzalı"
                      stackId="s"
                      fill="#10b981"
                      radius={[4, 0, 0, 4]}
                      className="cursor-pointer"
                    />
                    <Bar
                      dataKey="taslak"
                      name="Taslak / Bekleyen"
                      stackId="s"
                      fill="#f59e0b"
                      className="cursor-pointer"
                    />
                    <Bar
                      dataKey="eksik"
                      name="Oluşturulmadı"
                      stackId="s"
                      fill="#cbd5e1"
                      radius={[0, 4, 4, 0]}
                      className="cursor-pointer"
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </Card>

        {/* Sağ: Yaklaşık Maliyet & Firma Teklif Karşılaştırması */}
        <Card
          title="Yaklaşık Maliyet ve Firma Teklifleri"
          className="lg:col-span-7"
          aside={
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
          }
        >
          <div className="space-y-3">
            {/* Referans: Yaklaşık Maliyet */}
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3 dark:border-amber-900/50 dark:bg-amber-950/20">
              <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-amber-900 dark:text-amber-200">
                  Yaklaşık Maliyet (Referans)
                </span>
                <b className="tabular-nums text-amber-900 dark:text-amber-200">
                  {fmt(ym)}
                </b>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-amber-100 dark:bg-amber-950">
                <div
                  className="h-full rounded-full bg-amber-400 transition-all duration-300"
                  style={{ width: `${(ym / max) * 100}%` }}
                />
              </div>
            </div>

            {firms.length > 0
              ? (
                <div className="space-y-3">
                  <div className="h-56 w-full min-w-0 rounded-xl border border-slate-100 bg-slate-50/40 p-2 dark:border-slate-800 dark:bg-slate-900/30">
                    <ResponsiveContainer width="100%" height={208} minWidth={0} initialDimension={{ width: 500, height: 208 }}>
                      <BarChart
                        data={firmChartData}
                        layout="vertical"
                        margin={{ top: 8, right: 20, left: 4, bottom: 4 }}
                        barSize={20}
                      >
                        <XAxis
                          type="number"
                          domain={[0, max]}
                          tickFormatter={(v) =>
                            v >= 1000 ? `${Math.round(v / 1000)}K` : String(v)}
                          tick={{ fontSize: 10, fill: "#64748b" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          type="category"
                          dataKey="name"
                          width={120}
                          tick={{ fontSize: 11, fontWeight: 600, fill: "#475569" }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          formatter={(value) => [fmt(Number(value)), "Teklif"]}
                          labelFormatter={(label, payload) =>
                            payload?.[0]?.payload?.fullName || String(label)}
                          cursor={{ fill: "rgba(148, 163, 184, 0.12)" }}
                          contentStyle={{
                            borderRadius: "10px",
                            border: "1px solid #e2e8f0",
                            fontSize: "11px",
                            fontWeight: 600,
                            padding: "6px 10px",
                          }}
                        />
                        {ym > 0 && (
                          <ReferenceLine
                            x={ym}
                            stroke="#f59e0b"
                            strokeDasharray="4 4"
                            strokeWidth={2}
                          />
                        )}
                        <Bar
                          dataKey="teklif"
                          radius={[0, 6, 6, 0]}
                        >
                          {firmChartData.map((entry, idx) => (
                            <Cell
                              key={`${entry.name}-${idx}`}
                              fill={entry.isWinner ? "#10b981" : "#94a3b8"}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="space-y-2">
                  {firms.map((f, i) => {
                    const isWinner = i === win;
                    const diffPct = ym > 0 && f.t > 0
                      ? ((f.t - ym) / ym) * 100
                      : null;
                    return (
                      <div
                        key={f.v + i}
                        className={`rounded-xl border p-3 transition-colors ${
                          isWinner
                            ? "border-emerald-200 bg-emerald-50/50 dark:border-emerald-900/60 dark:bg-emerald-950/20"
                            : "border-slate-200/80 bg-slate-50/50 dark:border-slate-700/70 dark:bg-slate-900/30"
                        }`}
                      >
                        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex min-w-0 items-center gap-2">
                            {isWinner && (
                              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-emerald-500 text-white">
                                <Icon name="trophy" className="size-3" />
                              </span>
                            )}
                            <span className="truncate font-semibold text-slate-800 dark:text-slate-100">
                              {f.n}
                            </span>
                            {isWinner && (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300">
                                Kazanan
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 tabular-nums">
                            {diffPct !== null && (
                              <span
                                className={`text-[11px] font-semibold ${
                                  diffPct <= 0
                                    ? "text-emerald-600 dark:text-emerald-400"
                                    : "text-rose-600 dark:text-rose-400"
                                }`}
                              >
                                {diffPct > 0 ? "+" : ""}
                                {diffPct.toFixed(1).replace(".", ",")}%
                              </span>
                            )}
                            <b className="text-slate-900 dark:text-white">
                              {fmt(f.t)}
                            </b>
                          </div>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isWinner
                                ? "bg-emerald-500"
                                : "bg-slate-400 dark:bg-slate-500"
                            }`}
                            style={{ width: `${(f.t / max) * 100}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                  </div>
                </div>
              )
              : (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  Henüz firma teklifi eklenmedi. Piyasa fiyat araştırması
                  ekranından teklif ekleyerek karşılaştırmayı görebilirsiniz.
                </div>
              )}
          </div>
        </Card>
      </div>
    </div>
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
              title="Genel dosya düzenleme ekranını aç"
            >
              Dosyayı Düzenle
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
            className={`${INPUT} disabled:opacity-60`}
            disabled={vm.durum === "tamamlandi"}
            value={vm.tarihler.acilis}
            onChange={(e) =>
              patch({ tarihler: { ...vm.tarihler, acilis: e.target.value } })}
          />
        </Field>
        <Field label="Son teklif">
          <input
            type="date"
            className={`${INPUT} disabled:opacity-60`}
            disabled={vm.durum === "tamamlandi"}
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
            className={`${INPUT} disabled:opacity-60`}
            disabled={vm.durum === "tamamlandi"}
            value={vm.tarihler.teslim}
            onChange={(e) =>
              patch({ tarihler: { ...vm.tarihler, teslim: e.target.value } })}
          />
        </Field>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Btn
          v="primary"
          onClick={onKaydet}
          disabled={vm.durum === "tamamlandi"}
        >
          Kaydet
        </Btn>
        {vm.durum === "tamamlandi" && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
            <Icon name="lock" className="size-3.5" />
            Dosya kilitli
          </span>
        )}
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
