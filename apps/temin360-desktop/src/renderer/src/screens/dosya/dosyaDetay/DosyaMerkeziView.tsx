import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_AKSIYONLAR,
  type Doc,
  type DocStatus,
  type DosyaMerkeziProps,
  type DosyaViewModel,
  FLOW,
  fmt,
  type ReqKey,
  type Requirement,
  type ToastMsg,
  type Todo,
} from "./merkez/types";
import { Btn, FixDrawer, Icon } from "./merkez/uiPrimitives";
import { ControlBar, StageStepper } from "./merkez/ControlBarAndStepper";
import { WorkArea } from "./merkez/WorkArea";
import { DocumentList } from "./merkez/DocumentList";
import { AnalyticsPanel, ManagementPanel } from "./merkez/AnalyticsAndManagement";
import { BelgelerSayfasi } from "./merkez/BelgelerSayfasi";

export function DosyaMerkeziView(
  {
    vm,
    onChange,
    onBelgeAc,
    onBelgeYazdir,
    onAksiyon,
    onKaydet,
    onOpenStage,
    quickTools,
    onQuickTool,
    renderBelgeOnizleme,
    notlarSlot,
  }: DosyaMerkeziProps,
) {
  const vmRef = useRef(vm);
  vmRef.current = vm;

  const patch = (p: Partial<DosyaViewModel>) => {
    const next = { ...vmRef.current, ...p };
    vmRef.current = next;
    onChange?.(next);
  };

  const docs = vm.belgeler;
  const req = vm.onKosullar;
  const win = vm.kazananIndex;
  const todo = vm.yapilacaklar;

  const setDocs = (u: Doc[] | ((d: Doc[]) => Doc[])) =>
    patch({
      belgeler: typeof u === "function" ? u(vmRef.current.belgeler) : u,
    });

  const setReq = (
    u:
      | Record<ReqKey, Requirement>
      | ((r: Record<ReqKey, Requirement>) => Record<ReqKey, Requirement>),
  ) =>
    patch({
      onKosullar: typeof u === "function" ? u(vmRef.current.onKosullar) : u,
    });

  const setWin = (kazananIndex: number) => patch({ kazananIndex });
  const setTodo = (yapilacaklar: Todo[]) => patch({ yapilacaklar });

  const [sayfa, setSayfa] = useState<"merkez" | "belgeler">("merkez");
  const [sel, setSel] = useState(1);
  const [all, setAll] = useState(false);
  const [picked, setPicked] = useState<number[]>([]);
  const [fixKey, setFixKey] = useState<ReqKey | null>(null);
  const [msg, setMsg] = useState<ToastMsg | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const toast = (m: string, u?: () => void) => {
    setMsg({ m, u });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMsg(null), 5000);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFixKey(null);
        setPicked([]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const totalDocs = docs.length || 1;
  const pct = Math.round(
    (docs.filter((d) => d.st === 3).length / totalDocs) * 100,
  );
  const blocked = (d: Doc) => !!d.req && !req[d.req].ok;

  const advance = (id: number) => {
    const d = docs.find((x) => x.id === id);
    if (!d || d.st >= 3) return;
    setDocs((ds) =>
      ds.map((x) => (x.id === id ? { ...x, st: (d.st + 1) as DocStatus } : x))
    );
    toast(
      `${d.n}: ${FLOW[d.st + 1].label}`,
      () =>
        setDocs((ds) => ds.map((x) => (x.id === id ? { ...x, st: d.st } : x))),
    );
  };

  const setDocStatus = (id: number, nextSt: DocStatus) => {
    const d = docs.find((x) => x.id === id);
    if (!d || d.st === nextSt) return;
    const prevSt = d.st;
    setDocs((ds) => ds.map((x) => (x.id === id ? { ...x, st: nextSt } : x)));
    toast(
      `${d.n}: ${FLOW[nextSt].label}`,
      () =>
        setDocs((ds) =>
          ds.map((x) => (x.id === id ? { ...x, st: prevSt } : x))
        ),
    );
  };

  const bulk = () => {
    const prev = docs;
    const ids = docs
      .filter((d) => picked.includes(d.id) && !blocked(d) && d.st < 3)
      .map((d) => d.id);
    const skipped = picked.length - ids.length;
    setDocs((ds) =>
      ds.map((d) =>
        ids.includes(d.id) ? { ...d, st: 3 as DocStatus } : d
      )
    );
    setPicked([]);
    toast(
      `${ids.length} belge imzalı olarak işaretlendi${
        skipped ? `, ${skipped} belge atlandı` : ""
      }`,
      () => setDocs(prev),
    );
  };

  const pack = () => {
    const n =
      docs.filter((d) => d.s === sel && d.st === 0 && !blocked(d)).length;
    const prev = docs;
    setDocs((ds) =>
      ds.map((d) =>
        d.s === sel && d.st === 0 && !blocked(d)
          ? { ...d, st: 1 as DocStatus }
          : d
      )
    );
    toast(
      n
        ? `${n} belge taslak oldu`
        : "Üretilecek belge yok (eksik ön koşul olabilir)",
      n ? () => setDocs(prev) : undefined,
    );
  };

  const saveFix = (k: ReqKey) => {
    setReq((r) => ({ ...r, [k]: { ...r[k], ok: true } }));
    setFixKey(null);
    toast("Kaydedildi");
  };

  const belgeEkle = (s: number, n: string) => {
    const id = Math.max(-1, ...docs.map((d) => d.id)) + 1;
    setDocs((ds) => [...ds, { id, n, s, st: 0 as DocStatus }]);
    toast(`${n} eklendi`);
  };

  const openDocByName = (docName: string) => {
    const norm = (s: string) => s.toLocaleLowerCase("tr").trim();
    const target = norm(docName);
    const found = docs.find((d) => {
      const dn = norm(d.n);
      return dn === target || dn.includes(target) || target.includes(dn);
    });
    if (found) {
      onBelgeAc?.(found);
      toast(`Açıldı: ${found.n}`);
    } else {
      onBelgeAc?.({ id: -1, s: sel, n: docName, st: 1 });
      toast(`Açıldı: ${docName}`);
    }
  };

  return (
    <div className="min-h-screen w-full overflow-x-hidden bg-gradient-to-b from-slate-200/70 via-slate-50 to-slate-50 px-3 pb-6 text-sm text-slate-800 antialiased dark:from-slate-950 dark:via-slate-900 dark:to-slate-900 dark:text-slate-100 md:px-5">
      <div className="mx-auto w-full max-w-[1680px]">
        {/* Üst başlık */}
        <header className="relative mb-3 mt-3 overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-900 p-5 text-white shadow-xl shadow-slate-900/25 md:p-6">
          <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-blue-500/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-indigo-500/20 blur-3xl" />
          <div className="relative flex flex-wrap items-start justify-between gap-5">
            <div className="min-w-0 max-w-2xl">
              <nav
                aria-label="Konum"
                className="flex flex-wrap items-center gap-1 text-xs text-slate-300"
              >
                Satın Alma Masası <Icon name="chevron" className="size-3" />{" "}
                Doğrudan Temin (4734) <Icon name="chevron" className="size-3" />
                <span className="font-semibold text-white">
                  Dosya {vm.dosyaNo}
                </span>
              </nav>
              <h1 className="mt-2 text-xl font-bold leading-snug tracking-tight md:text-2xl">
                {vm.baslik}
              </h1>
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-300">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-semibold ring-1 ring-inset ${
                    vm.durum === "devam"
                      ? "bg-amber-400/15 text-amber-200 ring-amber-300/30"
                      : "bg-emerald-400/15 text-emerald-200 ring-emerald-300/30"
                  }`}
                >
                  <i
                    className={`size-1.5 rounded-full ${
                      vm.durum === "devam" ? "bg-amber-300" : "bg-emerald-300"
                    }`}
                  />
                  {vm.durum === "devam" ? "Devam ediyor" : "Tamamlandı"}
                </span>
                <span>
                  {vm.tur} işi · {vm.birim} · {vm.kalemler.length} kalem
                </span>
              </div>
            </div>

            <div className="flex w-full flex-col gap-3 md:w-auto md:items-end">
              <div className="rounded-xl bg-white/10 px-4 py-3 ring-1 ring-inset ring-white/15 backdrop-blur md:min-w-[280px] md:text-right">
                <div className="text-[11px] text-slate-300">
                  Yaklaşık maliyet
                </div>
                <div className="text-2xl font-bold tabular-nums">
                  {fmt(vm.yaklasikMaliyet)}
                </div>
                <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-300">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15">
                    <i
                      className="block h-full rounded-full bg-gradient-to-r from-emerald-400 to-emerald-300 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="tabular-nums">%{pct} imzalı</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5 [&>button]:flex-1 md:[&>button]:flex-none">
                {(vm.aksiyonlar ?? DEFAULT_AKSIYONLAR).map((a) => (
                  <Btn
                    key={a.id}
                    v={a.v}
                    icon={a.icon}
                    onClick={() => {
                      if (onAksiyon) onAksiyon(a.id);
                      else toast(`${a.label} tetiklendi`);
                    }}
                  >
                    {a.label}
                  </Btn>
                ))}
              </div>
            </div>
          </div>
        </header>

        {/* Sayfa sekmeleri */}
        <div
          role="tablist"
          className="mb-2.5 inline-flex rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-900/5 dark:bg-slate-800 dark:ring-white/10"
        >
          {([
            ["merkez", "Dosya Merkezi"],
            ["belgeler", `Belgeler (${docs.length})`],
          ] as const).map(([k, l]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={sayfa === k}
              onClick={() => setSayfa(k)}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                sayfa === k
                  ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              {l}
            </button>
          ))}
        </div>

        {sayfa === "merkez"
          ? (
            <>
              <ControlBar
                req={req}
                kalemCount={vm.kalemler.length}
                firmCount={vm.firmalar.length}
                signedCount={docs.filter((d) => d.st === 3).length}
                totalDocs={docs.length}
                onFix={setFixKey}
                quickTools={quickTools}
                onQuickTool={onQuickTool}
              />
              <StageStepper
                stages={vm.asamalar}
                docs={docs}
                sel={sel}
                onSelect={setSel}
              />

              <main className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] 2xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1.2fr)_minmax(0,0.9fr)]">
                <div className="min-w-0 space-y-3">
                  <WorkArea
                    stages={vm.asamalar}
                    firms={vm.firmalar}
                    ym={vm.yaklasikMaliyet}
                    kalemler={vm.kalemler}
                    sel={sel}
                    win={win}
                    setWin={setWin}
                    toast={toast}
                    onOpenStage={onOpenStage}
                    onAksiyon={onAksiyon}
                    onOpenDoc={openDocByName}
                  />
                  <ManagementPanel
                    docs={docs}
                    req={req}
                    onFix={setFixKey}
                    todo={todo}
                    setTodo={setTodo}
                    vm={vm}
                    patch={patch}
                    onKaydet={() => {
                      onKaydet?.(vmRef.current);
                      toast("Kaydedildi");
                    }}
                    onAksiyon={onAksiyon}
                    onOpenDoc={openDocByName}
                  />
                  {notlarSlot}
                </div>

                <div className="min-w-0 space-y-3">
                  <DocumentList
                    stages={vm.asamalar}
                    docs={docs}
                    req={req}
                    sel={sel}
                    all={all}
                    setAll={setAll}
                    onAdvance={advance}
                    onSetStatus={setDocStatus}
                    onFix={setFixKey}
                    onPack={pack}
                    onUploadSigned={onAksiyon
                      ? () => onAksiyon("imzali-yukle")
                      : undefined}
                    picked={picked}
                    setPicked={setPicked}
                    onBulk={bulk}
                    onPrint={() =>
                      toast(`${picked.length} belge yazdırma kuyruğuna eklendi`)}
                    onOpen={(d) => {
                      onBelgeAc?.(d);
                      toast(`Açıldı: ${d.n}`);
                    }}
                  />
                </div>

                <div className="min-w-0 lg:col-span-2 2xl:col-span-1">
                  <AnalyticsPanel
                    firms={vm.firmalar}
                    ym={vm.yaklasikMaliyet}
                    docs={docs}
                    req={req}
                    win={win}
                    onOpenStage={onOpenStage}
                    onOpenDoc={openDocByName}
                  />
                </div>
              </main>
            </>
          )
          : (
            <BelgelerSayfasi
              vm={vm}
              docs={docs}
              req={req}
              onAdvance={advance}
              onSetStatus={setDocStatus}
              onFix={setFixKey}
              onEkle={belgeEkle}
              onAc={(d) => {
                onBelgeAc?.(d);
                toast(`Açıldı: ${d.n}`);
              }}
              onYazdir={(d) => {
                onBelgeYazdir?.(d);
                toast(`Yazdırma kuyruğuna eklendi: ${d.n}`);
              }}
              onUploadSigned={onAksiyon
                ? () => onAksiyon("imzali-yukle")
                : undefined}
              renderBelgeOnizleme={renderBelgeOnizleme}
            />
          )}
      </div>

      <FixDrawer
        k={fixKey}
        req={req}
        onSave={saveFix}
        onClose={() => setFixKey(null)}
      />

      <div
        role="status"
        aria-live="polite"
        className={`fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-40 flex w-max max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-xs font-medium text-white shadow-lg transition-all dark:bg-white dark:text-slate-900 ${
          msg
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-2 opacity-0"
        }`}
      >
        <Icon name="check" className="size-3.5 text-emerald-400" />
        {msg?.m}
        {msg?.u && (
          <button
            type="button"
            onClick={() => {
              msg.u!();
              setMsg(null);
            }}
            className="ml-1 rounded-md bg-white/15 px-2 py-0.5 font-bold hover:bg-white/25 dark:bg-slate-900/10"
          >
            Geri al
          </button>
        )}
      </div>
    </div>
  );
}

export default DosyaMerkeziView;
