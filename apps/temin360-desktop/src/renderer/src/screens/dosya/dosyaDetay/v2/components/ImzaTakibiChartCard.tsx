import React from "react";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowRight, FileSignature } from "lucide-react";
import type { DocStats } from "../index.types";

export interface ImzaTakibiChartCardProps {
  docStats: DocStats;
  onOpenBelgeler: () => void;
  onOpenStage: (stageNo: number) => void;
}

export function ImzaTakibiChartCard({
  docStats,
  onOpenBelgeler,
  onOpenStage,
}: ImzaTakibiChartCardProps): React.JSX.Element {
  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200/70 dark:bg-emerald-950/50 dark:text-emerald-400 dark:ring-emerald-800/60">
            <FileSignature className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
              İmza Takibi &amp; Belge Dağılımı
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {docStats.totalCount} belge üzerinden aşama bazlı imza ilerlemesi
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenBelgeler}
          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-semibold text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-blue-700 cursor-pointer"
        >
          <span>Belgeler &amp; İmzalar</span>
          <ArrowRight className="h-3 w-3" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
        <div className="flex flex-wrap items-center gap-4 lg:col-span-5">
          <div className="relative h-32 w-32 shrink-0 min-w-0">
            <ResponsiveContainer width="100%" height={128} minWidth={0} initialDimension={{ width: 128, height: 128 }}>
              <PieChart>
                <Pie
                  data={docStats.pieData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={38}
                  outerRadius={54}
                  paddingAngle={2}
                  strokeWidth={0}
                >
                  {docStats.pieData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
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
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-lg font-black leading-none tabular-nums text-slate-900 dark:text-white">
                %{docStats.signedPct}
              </span>
              <span className="mt-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-slate-400">
                İmzalı
              </span>
            </div>
          </div>

          <div className="grid flex-1 grid-cols-1 gap-2 min-w-[160px]">
            <div className="flex items-center justify-between rounded-xl border border-emerald-200/70 bg-emerald-50/50 px-3 py-1.5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
              <span className="flex items-center gap-2 text-[11.5px] font-semibold text-emerald-800 dark:text-emerald-300">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                İmzalı
              </span>
              <span className="text-xs font-black tabular-nums text-emerald-900 dark:text-emerald-200">
                {docStats.signed}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-amber-200/70 bg-amber-50/50 px-3 py-1.5 dark:border-amber-900/50 dark:bg-amber-950/20">
              <span className="flex items-center gap-2 text-[11.5px] font-semibold text-amber-800 dark:text-amber-300">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                Taslak / Bekleyen
              </span>
              <span className="text-xs font-black tabular-nums text-amber-900 dark:text-amber-200">
                {docStats.inProgress}
              </span>
            </div>
            <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/70 px-3 py-1.5 dark:border-slate-800 dark:bg-slate-800/40">
              <span className="flex items-center gap-2 text-[11.5px] font-semibold text-slate-600 dark:text-slate-300">
                <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-slate-600" />
                Oluşturulmadı
              </span>
              <span className="text-xs font-black tabular-nums text-slate-800 dark:text-slate-100">
                {docStats.missing}
              </span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="h-44 w-full min-w-0 rounded-xl border border-slate-100 bg-slate-50/40 p-2 dark:border-slate-800 dark:bg-slate-800/20">
            <ResponsiveContainer width="100%" height={160} minWidth={0} initialDimension={{ width: 400, height: 160 }}>
              <BarChart
                data={docStats.barData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                barSize={18}
                onClick={(state) => {
                  const clickedName = state?.activeLabel;
                  const found = docStats.barData.find(
                    (b) => b.name === clickedName,
                  );
                  if (found) onOpenStage(found.s);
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
                  width={76}
                  tick={{
                    fontSize: 11,
                    fontWeight: 600,
                    fill: "#475569",
                  }}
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
                  stackId="a"
                  fill="#10b981"
                  radius={[4, 0, 0, 4]}
                  className="cursor-pointer"
                />
                <Bar
                  dataKey="taslak"
                  name="Taslak / Bekleyen"
                  stackId="a"
                  fill="#f59e0b"
                  className="cursor-pointer"
                />
                <Bar
                  dataKey="eksik"
                  name="Oluşturulmadı"
                  stackId="a"
                  fill="#cbd5e1"
                  radius={[0, 4, 4, 0]}
                  className="cursor-pointer"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
}
