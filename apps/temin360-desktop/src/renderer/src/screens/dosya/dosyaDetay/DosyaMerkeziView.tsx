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
import {
  AnalyticsPanel,
  ManagementPanel,
} from "./merkez/AnalyticsAndManagement";
import { BelgelerSayfasi } from "./merkez/BelgelerSayfasi";
import { DossierHeroCard } from "../../../components/dossier/DossierHeroCard";

export function DosyaMerkeziView(
  {
    vm,
    onChange,
    onBelgeAc,
    onBelgeYazdir,
    onAksiyon,
    onKaydet,
    onOpenStage,
    onManageBelgeler,
    belgeYonetimSlot,
    quickTools,
    onQuickTool,
    renderBelgeOnizleme,
    belgelerSlot,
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

  const [sayfa, setSayfa] = useState<"merkez" | "belgeler" | "analitik">(
    "merkez",
  );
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

  const isLocked = vm.durum === "tamamlandi";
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
      ds.map((d) => ids.includes(d.id) ? { ...d, st: 3 as DocStatus } : d)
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
        {/* Üst başlık — Ortak tema-duyarlı DossierHeroCard */}
        <DossierHeroCard
          accentTone="blue"
          className="mb-3 mt-3"
          breadcrumb={
            <nav
              aria-label="Konum"
              className="flex flex-wrap items-center gap-1"
            >
              <span>Satın Alma Masası</span>
              <Icon name="chevron" className="size-3" />
              <span>Doğrudan Temin (4734)</span>
              <Icon name="chevron" className="size-3" />
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                Dosya {vm.dosyaNo}
              </span>
            </nav>
          }
          title={vm.baslik}
          meta={
            <>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-semibold ring-1 ring-inset ${
                  vm.durum === "devam"
                    ? "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:ring-amber-400/30"
                    : "bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:ring-emerald-400/30"
                }`}
              >
                <i
                  className={`size-1.5 rounded-full ${
                    vm.durum === "devam" ? "bg-amber-500" : "bg-emerald-500"
                  }`}
                />
                {vm.durum === "devam" ? "Devam ediyor" : "Tamamlandı"}
              </span>
              <span>
                {vm.tur} işi · {vm.birim} · {vm.kalemler.length} kalem
              </span>
            </>
          }
          costLabel="Yaklaşık Maliyet"
          costFormatted={fmt(vm.yaklasikMaliyet)}
          progressPercent={pct}
          progressLabel={`%${pct} imzalı`}
          actions={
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
          }
        />

        {/* Durum bazlı dosya kilit uyarısı */}
        {isLocked && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200/90 bg-emerald-50/90 px-4 py-2.5 text-xs text-emerald-900 shadow-xs dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-200">
            <div className="flex items-center gap-2 font-medium">
              <Icon name="lock" className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>
                Bu dosya <b>Tamamlandı</b> durumunda olduğu için salt okunur
                kilitlidir. Düzenleme yapmak için kilidi açabilirsiniz.
              </span>
            </div>
            <Btn
              v="default"
              icon="unlock"
              onClick={() => {
                patch({ durum: "devam" });
                toast("Dosya kilidi açıldı — Devam ediyor");
              }}
            >
              Kilidi Aç
            </Btn>
          </div>
        )}

        {/* Sayfa sekmeleri */}
        <div
          role="tablist"
          aria-label="Dosya görünümleri"
          className="mb-3 flex w-full gap-1 overflow-x-auto rounded-xl bg-white p-1 shadow-sm ring-1 ring-slate-900/5 sm:inline-flex sm:w-auto dark:bg-slate-800 dark:ring-white/10"
        >
          {([
            ["merkez", "Dosya Merkezi", "layers", undefined],
            ["belgeler", "Belgeler", "file", `${docs.length}`],
            ["analitik", "Analitik", "trend", `%${pct}`],
          ] as const).map(([k, l, icon, badge]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={sayfa === k}
              onClick={() => setSayfa(k)}
              className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                sayfa === k
                  ? "bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              <Icon name={icon} className="size-3.5 opacity-85" />
              <span>{l}</span>
              {badge && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none tabular-nums ${
                    sayfa === k
                      ? "bg-white/20 text-white dark:bg-slate-900/15 dark:text-slate-900"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                  }`}
                >
                  {badge}
                </span>
              )}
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

              <main className="grid grid-cols-1 items-start gap-3 lg:grid-cols-12">
                <div className="min-w-0 space-y-3 lg:col-span-5">
                  <WorkArea
                    stages={vm.asamalar}
                    docs={docs}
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
                    onBelgeAc={(d) => {
                      onBelgeAc?.(d);
                      toast(`Açıldı: ${d.n}`);
                    }}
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

                <div className="min-w-0 space-y-3 lg:col-span-7">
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
                    onManageDb={onManageBelgeler}
                    onUploadSigned={onAksiyon
                      ? () => onAksiyon("imzali-yukle")
                      : undefined}
                    picked={picked}
                    setPicked={setPicked}
                    onBulk={bulk}
                    onPrint={() =>
                      toast(
                        `${picked.length} belge yazdırma kuyruğuna eklendi`,
                      )}
                    onOpen={(d) => {
                      onBelgeAc?.(d);
                      toast(`Açıldı: ${d.n}`);
                    }}
                  />
                  {belgeYonetimSlot}
                </div>
              </main>
            </>
          )
          : sayfa === "analitik"
          ? (
            <div className="mx-auto w-full">
              <AnalyticsPanel
                firms={vm.firmalar}
                ym={vm.yaklasikMaliyet}
                docs={docs}
                req={req}
                win={win}
                stages={vm.asamalar}
                onOpenStage={onOpenStage}
                onOpenDoc={openDocByName}
              />
            </div>
          )
          : belgelerSlot
          ? (
            <div className="w-full">{belgelerSlot}</div>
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
