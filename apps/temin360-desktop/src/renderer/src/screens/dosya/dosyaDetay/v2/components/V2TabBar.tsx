import React from "react";
import { cn } from "../../../../../utils/cn";
import { getVisibleV2Tabs, type DosyaAlimTuru } from "../index.constants";
import type { V2Tab } from "../index.types";

export interface V2TabBarProps {
  activeTab: V2Tab;
  onSelectTab: (tab: V2Tab) => void;
  tur: DosyaAlimTuru;
  missingCount?: number;
}

export function V2TabBar({
  activeTab,
  onSelectTab,
  tur,
  missingCount = 0,
}: V2TabBarProps): React.JSX.Element {
  const visibleTabs = getVisibleV2Tabs(tur);

  return (
    <div className="w-full min-w-0 overflow-hidden border-b border-slate-200 dark:border-slate-800">
      <nav
        aria-label="Dosya sekmeleri"
        className="flex flex-nowrap items-center gap-0.5 sm:gap-1 overflow-x-auto overscroll-x-contain scroll-smooth snap-x snap-mandatory pb-px pt-2 [scrollbar-width:thin]"
      >
        {visibleTabs.map((tab) => {
          const TabIcon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              title={
                tab.beta
                  ? `${tab.label} (Beta - geliştirme aşamasında)`
                  : undefined
              }
              className={cn(
                "group relative inline-flex shrink-0 snap-start items-center gap-1.5 sm:gap-2 whitespace-nowrap border-b-2 px-2.5 sm:px-3.5 py-2.5 text-[11.5px] sm:text-xs font-bold transition-colors cursor-pointer",
                isActive
                  ? "border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200",
              )}
            >
              <TabIcon className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
              {tab.id === "eksikler" && missingCount > 0 && (
                <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-black leading-none text-white tabular-nums dark:bg-amber-400 dark:text-slate-950">
                  {missingCount}
                </span>
              )}
              {tab.beta && (
                <>
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 -translate-y-1.5 rounded-full bg-amber-500 ring-2 ring-amber-500/20 transition-opacity duration-150 group-hover:opacity-0 dark:bg-amber-400 dark:ring-amber-400/25"
                  />
                  <span className="pointer-events-none absolute right-1 top-0.5 rounded-full bg-amber-500 px-1.5 py-[1px] text-[8.5px] font-extrabold uppercase leading-tight tracking-wider text-white opacity-0 shadow-2xs transition-all duration-150 group-hover:opacity-100 dark:bg-amber-400 dark:text-slate-950">
                    Beta
                  </span>
                </>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
