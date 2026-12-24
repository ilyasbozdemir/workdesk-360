import React from "react";
import {
  CreditCard,
  FileCheck2,
  FileText,
  Hammer,
  LayoutDashboard,
  MessageSquare,
  Package,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import { cn } from "../../../../../utils/cn";
import type { V2Tab } from "../index.types";

export interface V2TabBarProps {
  activeTab: V2Tab;
  onSelectTab: (tab: V2Tab) => void;
}

const TABS: Array<{
  id: V2Tab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "surec", label: "Gösterge Paneli", icon: LayoutDashboard },
  { id: "malzeme", label: "Malzeme Listesi", icon: Package },
  { id: "piyasa", label: "Teklifler", icon: Users },
  { id: "belgeler", label: "Belgeler", icon: FileText },
  { id: "tutanaklar", label: "Tutanaklar", icon: FileCheck2 },
  { id: "hakedis", label: "Hakediş", icon: Hammer },
  { id: "fatura", label: "Fatura ve Ödeme", icon: CreditCard },
  { id: "notlar", label: "Notlar", icon: MessageSquare },
  { id: "detay", label: "Dosya Detayı", icon: SlidersHorizontal },
];

export function V2TabBar({
  activeTab,
  onSelectTab,
}: V2TabBarProps): React.JSX.Element {
  return (
    <nav className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
      {TABS.map((tab) => {
        const TabIcon = tab.icon;
        const isActive = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectTab(tab.id)}
            className={cn(
              "inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-2.5 text-xs font-bold transition-colors cursor-pointer",
              isActive
                ? "border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400"
                : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200",
            )}
          >
            <TabIcon className="h-3.5 w-3.5" />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
