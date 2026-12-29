import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { type Doc, type Firm, FLOW, fmt, type Kalem, type Stage } from "./types";
import {
  Badge,
  Btn,
  Callout,
  Card,
  Field,
  Icon,
  INPUT,
  Table,
} from "./uiPrimitives";

export interface WorkAreaProps {
  stages: Stage[];
  docs?: Doc[];
  firms: Firm[];
  ym: number;
  kalemler: Kalem[];
  sel: number;
  win: number;
  setWin: (i: number) => void;
  toast: (m: string, u?: () => void) => void;
  onOpenStage?: (stageNo: number) => void;
  onAksiyon?: (id: string) => void;
  onOpenDoc?: (docName: string) => void;
  onBelgeAc?: (doc: Doc) => void;
}

const STAGE_SMART_ACTIONS: Record<
  number,
  { stageLabel: string; docLabel: string; docName: string }
> = {
  1: {
    stageLabel: "Kalemleri Yönet",
    docLabel: "İhtiyaç Listesi",
    docName: "İhtiyaç Listesi",
  },
  2: {
    stageLabel: "Fiyat & Firmaları Yönet",
    docLabel: "Fiyat Tutanağı",
    docName: "Piyasa Fiyat Tutanağı",
  },
  3: {
    stageLabel: "Yükleniciyi Yönet",
    docLabel: "Sipariş Formu",
    docName: "Kabul ve Sipariş Formu",
  },
  4: {
    stageLabel: "Kabul Ekranı",
    docLabel: "Muayene Tutanağı",
    docName: "Muayene Kabul Tutanağı",
  },
  5: {
    stageLabel: "Klasör Ekranı",
    docLabel: "Klasör Kapağı",
    docName: "Klasör Kapağı",
  },
};

export function WorkArea(
  {
    stages,
    docs,
    firms,
    ym,
    kalemler,
    sel,
    win,
    setWin,
    toast,
    onOpenStage,
    onAksiyon,
    onOpenDoc,
    onBelgeAc,
  }: WorkAreaProps,
) {
  const [belgeMenuOpen, setBelgeMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });
  const menuRef = useRef<HTMLDivElement>(null);
  const portalRef = useRef<HTMLDivElement>(null);
  const w = firms[win] ?? firms[0] ?? null;
  const smart = STAGE_SMART_ACTIONS[sel] ?? STAGE_SMART_ACTIONS[1];
  const stageDocs = (docs ?? []).filter((d) => d.s === sel);

  const updateMenuPosition = useCallback(() => {
    const rect = menuRef.current?.getBoundingClientRect();
    if (!rect) return;
    const menuWidth = Math.min(304, window.innerWidth - 16);
    const left = Math.max(
      8,
      Math.min(rect.left, window.innerWidth - menuWidth - 8),
    );
    const estimatedHeight = Math.min(340, 44 + stageDocs.length * 42);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const top = spaceBelow >= estimatedHeight || rect.top < estimatedHeight
      ? rect.bottom + 6
      : Math.max(8, rect.top - estimatedHeight - 6);
    setMenuPos({ top, left });
  }, [stageDocs.length]);

  useEffect(() => {
    setBelgeMenuOpen(false);
  }, [sel]);

  useEffect(() => {
    if (!belgeMenuOpen) return;
    updateMenuPosition();
    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current?.contains(target) ||
        portalRef.current?.contains(target)
      ) {
        return;
      }
      setBelgeMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBelgeMenuOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", updateMenuPosition);
    window.addEventListener("scroll", updateMenuPosition, true);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", updateMenuPosition);
      window.removeEventListener("scroll", updateMenuPosition, true);
    };
  }, [belgeMenuOpen, updateMenuPosition]);

  return (
    <Card
      title={`${sel}. ${stages[sel - 1].n}`}
      aside={
        <div className="flex flex-wrap items-center gap-1.5">
          {stageDocs.length > 0 && (onBelgeAc || onOpenDoc) && (
            <div ref={menuRef} className="relative">
              <Btn
                v={belgeMenuOpen ? "primary" : "default"}
                icon="layers"
                onClick={() => setBelgeMenuOpen((o) => !o)}
                aria-haspopup="menu"
                aria-expanded={belgeMenuOpen}
                title={`${sel}. aşama belgelerini aç`}
              >
                <span>Belge İşlemleri</span>
                <span className="ml-0.5 rounded-full bg-slate-900/10 px-1.5 py-0.2 text-[10px] font-bold tabular-nums dark:bg-white/15">
                  {stageDocs.length}
                </span>
                <Icon
                  name="chevron"
                  className={`size-3 transition-transform ${
                    belgeMenuOpen ? "rotate-90" : ""
                  }`}
                />
              </Btn>
              {belgeMenuOpen &&
                typeof document !== "undefined" &&
                createPortal(
                  <div
                    ref={portalRef}
                    role="menu"
                    aria-label={`${sel}. aşama belge işlemleri`}
                    style={{ top: menuPos.top, left: menuPos.left }}
                    className="fixed z-[9999] w-[min(304px,calc(100vw-16px))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-800"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/90 px-3 py-2 text-[11px] font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-400">
                      <span className="truncate">{sel}. Aşama Belgeleri</span>
                      <span className="shrink-0 pl-2 tabular-nums">
                        {stageDocs.filter((d) => d.st === 3).length}/
                        {stageDocs.length} imzalı
                      </span>
                    </div>
                    <div className="max-h-72 overflow-y-auto py-1">
                      {stageDocs.map((d) => {
                        const flow = FLOW[d.st] ?? FLOW[0];
                        return (
                          <button
                            key={d.id}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setBelgeMenuOpen(false);
                              if (onBelgeAc) onBelgeAc(d);
                              else onOpenDoc?.(d.n);
                            }}
                            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs transition-colors hover:bg-blue-50/70 cursor-pointer dark:hover:bg-blue-950/30"
                          >
                            <span className="flex min-w-0 items-center gap-2 font-medium text-slate-800 dark:text-slate-100">
                              <Icon
                                name="file"
                                className="size-3.5 shrink-0 text-slate-400"
                              />
                              <span className="truncate">{d.n}</span>
                            </span>
                            <Badge cls={flow.badge} dot={flow.dot}>
                              {flow.label}
                            </Badge>
                          </button>
                        );
                      })}
                    </div>
                  </div>,
                  document.body,
                )}
            </div>
          )}
          {onOpenDoc && (
            <Btn
              v="ghost"
              icon="file"
              onClick={() => onOpenDoc(smart.docName)}
              title={`${smart.docName} belgesini aç`}
            >
              {smart.docLabel}
            </Btn>
          )}
          {onOpenStage && (
            <Btn
              v="primary"
              icon="external"
              onClick={() => onOpenStage(sel)}
            >
              {smart.stageLabel}
            </Btn>
          )}
        </div>
      }
    >
      {/* 1) İhtiyaç */}
      {sel === 1 && (
        <div className="space-y-3">
          {kalemler.length > 0
            ? (
              <Table head={["#", "Kalem", "Tür", "Miktar", "KDV"]}>
                {kalemler.map((k, i) => (
                  <tr key={k.ad + i}>
                    <td className="text-slate-400">{i + 1}</td>
                    <td className="font-medium">{k.ad}</td>
                    <td>{k.tur}</td>
                    <td className="tabular-nums">{k.miktar}</td>
                    <td className="tabular-nums">%{k.kdv}</td>
                  </tr>
                ))}
              </Table>
            )
            : (
              <p className="py-3 text-center text-xs text-slate-500">
                Henüz ihtiyaç kalemi eklenmedi.
              </p>
            )}
          <Callout tone="info" icon="info">
            Yaklaşık maliyet <b className="tabular-nums">{fmt(ym)}</b>
          </Callout>
        </div>
      )}

      {/* 2) Fiyat araştırması */}
      {sel === 2 && (
        firms.length > 0
          ? (
            <Table head={["Firma", "VKN", "Teklif", ""]}>
              {firms.map((f, i) => (
                <tr key={f.v + i}>
                  <td className="font-medium">
                    {f.n}{" "}
                    {i === win && (
                      <Badge cls="bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-900">
                        <Icon name="trophy" className="size-3" />Kazanan
                      </Badge>
                    )}
                  </td>
                  <td className="tabular-nums text-slate-500">{f.v}</td>
                  <td className="text-right tabular-nums font-medium">
                    {fmt(f.t)}
                  </td>
                  <td className="text-right">
                    {i !== win && (
                      <Btn
                        onClick={() => {
                          setWin(i);
                          toast(`${f.n} kazanan yapıldı`);
                        }}
                      >
                        Kazanan yap
                      </Btn>
                    )}
                  </td>
                </tr>
              ))}
            </Table>
          )
          : (
            <p className="py-3 text-center text-xs text-slate-500">
              Henüz davet edilen firma / teklif bulunmuyor.
            </p>
          )
      )}

      {/* 3) Yüklenici ve sipariş */}
      {sel === 3 && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-lg bg-emerald-50 p-3 ring-1 ring-emerald-200 dark:bg-emerald-950/40 dark:ring-emerald-900">
            <span className="grid size-9 place-items-center rounded-lg bg-emerald-600 text-white">
              <Icon name="trophy" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">
                {w ? w.n : "Henüz kazanan firma seçilmedi"}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-300">
                <span className="tabular-nums">{fmt(w?.t ?? 0)}</span>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Bütçe yılı">
              <input className={INPUT} defaultValue="2026" />
            </Field>
            <Field label="Ödenek tertibi">
              <input className={INPUT} placeholder="03.2.1.01" />
            </Field>
          </div>
        </div>
      )}

      {/* 4) Muayene ve kabul */}
      {sel === 4 && (
        <div className="space-y-3">
          <Callout
            action={
              <div className="flex flex-wrap gap-1.5">
                {onOpenStage && (
                  <Btn onClick={() => onOpenStage(4)}>Kabul Ekranı</Btn>
                )}
                {onAksiyon && (
                  <Btn
                    v="success"
                    icon="wallet"
                    onClick={() => onAksiyon("mali")}
                  >
                    Mali İşlemler &amp; Ödeme
                  </Btn>
                )}
              </div>
            }
          >
            Muayene, kabul ve ödeme işlemlerini 4. aşama ekranından veya Mali
            İşlemler üzerinden yönetin.
          </Callout>
          <Table head={["Tutanak", "Durum", "Tutar"]}>
            <tr>
              <td className="tabular-nums">1</td>
              <td>
                <Badge cls={FLOW[3].badge} dot={FLOW[3].dot}>
                  Kabul &amp; Ödeme
                </Badge>
              </td>
              <td className="text-right tabular-nums font-medium">
                {fmt(w?.t ?? 0)}
              </td>
            </tr>
          </Table>
        </div>
      )}

      {/* 5) Klasör ve kapaklar */}
      {sel === 5 && (
        <div className="space-y-2">
          {[
            { label: "Klasör kapağı", docName: "Klasör Kapağı" },
            { label: "Dosya kapağı / içindekiler", docName: "Dosya Kapağı" },
          ].map((item) => (
            <div
              key={item.label}
              className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/60 px-3 py-2.5 transition-colors hover:border-blue-300 hover:bg-blue-50/40 dark:border-slate-700/70 dark:bg-slate-900/40"
            >
              <span className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                <span className="grid size-7 place-items-center rounded-lg bg-white text-slate-500 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700">
                  <Icon name="file" className="size-3.5" />
                </span>
                {item.label}
              </span>
              <Btn
                onClick={() =>
                  onOpenDoc
                    ? onOpenDoc(item.docName)
                    : onOpenStage
                    ? onOpenStage(5)
                    : toast("Önizleme açıldı")}
              >
                Önizle
              </Btn>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
