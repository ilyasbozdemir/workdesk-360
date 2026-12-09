import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { APP_ROUTES } from "../../../../constants/routeConstants";
import { useTabStore } from "../../../../store/tabStore";
import { useWorkspaceStore } from "../../../../store/workspaceStore";
import { useAppEventListener } from "../../../../utils/appEvents";
import {
  actionableDocs,
  chronologyIssues,
  type DataId,
  type DocEval,
  type DosyaContextDTO,
  evaluateAll,
  levelInfo,
  type SnapshotMap,
  totalXp,
  unlockedAchievements,
  validateConfig,
} from "./belgeEngine";
import {
  INITIAL_CTX,
  loadRealDossierBundle,
  openLiveDossierDocument,
} from "./dosyaBelgeAdapter";
import type { DosyaBelgeWorkflowBundle } from "./types";
import { TopBar } from "./components/TopBar";
import { HeroCard } from "./components/HeroCard";
import { ParallelTabs } from "./components/ParallelTabs";
import { UpcomingStrip } from "./components/UpcomingStrip";
import { DoneList } from "./components/DoneList";
import { FillDrawer } from "./components/FillDrawer";

const EMPTY_SNAPS: SnapshotMap = {};

export function DosyaBelgeYonetimiScreen(): React.JSX.Element {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const search = useSearch({ strict: false }) as { dosyaId?: number | string };
  const { addTab } = useTabStore();
  const activeDosyaId = useWorkspaceStore((s) => s.activeDosyaId);
  const setActiveDosyaId = useWorkspaceStore((s) => s.setActiveDosyaId);

  const queryDosyaId = search?.dosyaId ? Number(search.dosyaId) : null;
  const dosyaId = queryDosyaId && !Number.isNaN(queryDosyaId)
    ? queryDosyaId
    : activeDosyaId;

  useEffect(() => {
    if (dosyaId && dosyaId !== activeDosyaId) {
      setActiveDosyaId(dosyaId);
    }
  }, [dosyaId, activeDosyaId, setActiveDosyaId]);

  const configIssues = useMemo(() => validateConfig(), []);

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerFocusField, setDrawerFocusField] = useState<DataId | null>(null);

  const {
    data: liveBundle,
    isFetching: liveFetching,
    refetch: refetchLive,
  } = useQuery<DosyaBelgeWorkflowBundle>({
    queryKey: ["dosya_belge_gated_live", dosyaId],
    queryFn: async () => {
      if (!dosyaId) return { ctx: INITIAL_CTX, snaps: {} };
      return loadRealDossierBundle(dosyaId);
    },
    enabled: Boolean(dosyaId),
    staleTime: 5_000,
  });

  useAppEventListener(
    ["dossier:updated", "bids:changed", "items:changed", "documents:changed"],
    () => {
      if (dosyaId) {
        void queryClient.invalidateQueries({
          queryKey: ["dosya_belge_gated_live", dosyaId],
        });
      }
    },
  );

  const ctx = useMemo<DosyaContextDTO>(
    () => liveBundle?.ctx ?? { ...INITIAL_CTX, dosyaId },
    [liveBundle, dosyaId],
  );

  const snaps = useMemo<SnapshotMap>(
    () => liveBundle?.snaps ?? EMPTY_SNAPS,
    [liveBundle],
  );

  const evals = useMemo(() => evaluateAll(ctx, snaps), [ctx, snaps]);
  const todo = useMemo(() => actionableDocs(evals), [evals]);
  const hero = useMemo(() => {
    if (selectedKey) {
      const explicit = todo.find((e) => e.node.key === selectedKey);
      if (explicit) return explicit;
    }
    return todo[0] ?? null;
  }, [selectedKey, todo]);

  const parallelDocs = useMemo(
    () => (hero ? todo.filter((e) => e.node.key !== hero.node.key) : []),
    [hero, todo],
  );

  const upcoming = useMemo(
    () =>
      evals.filter(
        (e) =>
          e.status !== "saved" && e.status !== "forbidden" &&
          e.rootBlockers.length > 0,
      ),
    [evals],
  );

  const done = useMemo(() => evals.filter((e) => e.status === "saved"), [
    evals,
  ]);
  const forbidden = useMemo(
    () => evals.filter((e) => e.status === "forbidden"),
    [evals],
  );
  const activeMandatory = useMemo(
    () => evals.filter((e) => e.uyg === "zorunlu" && e.status !== "forbidden"),
    [evals],
  );
  const finished = activeMandatory.length > 0 &&
    activeMandatory.every((e) => e.status === "saved");

  const activeDocKeys = useMemo(
    () =>
      new Set(
        evals.filter((e) => e.status !== "forbidden").map((e) => e.node.key),
      ),
    [evals],
  );

  const xpInfo = useMemo(() => levelInfo(totalXp(evals)), [evals]);
  const achievements = useMemo(() => unlockedAchievements(evals), [evals]);
  const chronology = useMemo(() => chronologyIssues(snaps), [snaps]);

  const go = useCallback(
    (route: string): void => {
      addTab(route);
      const [pathname, query] = route.split("?");
      if (query) {
        const searchObj = Object.fromEntries(new URLSearchParams(query).entries());
        navigate({ to: pathname as any, search: searchObj as any });
      } else {
        navigate({ to: route });
      }
    },
    [addTab, navigate],
  );

  const handleOpenDrawer = useCallback(
    (focusField: DataId | null = null): void => {
      setDrawerFocusField(focusField);
      setDrawerOpen(true);
    },
    [],
  );

  const handleOpenDoc = useCallback(
    (docEval: DocEval): void => {
      if (docEval.status === "locked" || docEval.status === "forbidden") return;
      openLiveDossierDocument(docEval, ctx, go);
    },
    [ctx, go],
  );

  return (
    <div className="h-full w-full flex flex-col overflow-hidden bg-slate-50/50 dark:bg-slate-950/50">
      <TopBar
        dosyaId={dosyaId}
        ctx={ctx}
        evals={evals}
        heroDocKey={hero?.node.key ?? null}
        xpInfo={xpInfo}
        achievements={achievements}
        chronology={chronology}
        notice={null}
        isRefreshing={liveFetching}
        onNavigateBack={() => go(APP_ROUTES.TAKIP)}
        onNavigateStage={go}
        onRefresh={() => {
          void refetchLive();
        }}
      />

      <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar px-3 sm:px-4 py-3">
        <div className="max-w-[1320px] mx-auto space-y-4">
          {configIssues.length > 0 && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-3.5 py-2.5 text-xs text-red-800 dark:text-red-200 space-y-1"
            >
              <p className="font-bold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  Süreç konfigürasyonunda (belgeSurec.json) hatalar bulundu:
                </span>
              </p>
              <ul className="list-disc pl-5 space-y-0.5">
                {configIssues.map((iss, i) => (
                  <li key={`${iss.code}-${i}`}>{iss.message}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] items-start">
            <main className="space-y-4 min-w-0">
              <HeroCard
                docEval={hero}
                finished={finished}
                activeDocKeys={activeDocKeys}
                onOpenDrawer={handleOpenDrawer}
                onSelectDocKey={(docKey) => {
                  const target = todo.find((d) => d.node.key === docKey);
                  if (target) setSelectedKey(docKey);
                }}
                onExecuteHero={handleOpenDoc}
              />

              <ParallelTabs
                docs={parallelDocs}
                selectedKey={hero?.node.key ?? null}
                onSelectDoc={(key) => setSelectedKey(key)}
              />

              <UpcomingStrip upcoming={upcoming} forbidden={forbidden} />
            </main>

            <DoneList
              done={done}
              forbidden={forbidden}
              onOpenDoc={handleOpenDoc}
              onRefreshDoc={handleOpenDoc}
            />
          </div>
        </div>
      </div>

      <FillDrawer
        isOpen={drawerOpen}
        docEval={hero}
        ctx={ctx}
        focusFieldId={drawerFocusField}
        onOpenStage={go}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}

export default DosyaBelgeYonetimiScreen;
