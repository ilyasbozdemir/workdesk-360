import type React from "react";
import {
  AlertTriangle,
  Building2,
  CreditCard,
  FileSignature,
  FileText,
  LayoutDashboard,
  MessageSquare,
  Package,
  ShieldCheck,
  SlidersHorizontal,
  Table,
  UserCheck,
  Users,
  Warehouse,
} from "lucide-react";
import type { DosyaDetayV2Props, PiyasaSubTab, V2Tab } from "./index.types";

export type DosyaAlimTuru = DosyaDetayV2Props["tur"];

export interface V2TabItem {
  id: V2Tab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  beta?: boolean;
  /** Yalnızca belirtilen alım türlerinde görünür; boşsa tüm türlerde açıktır. */
  visibleFor?: readonly DosyaAlimTuru[];
}

export const V2_TABS: readonly V2TabItem[] = [
  { id: "ozet", label: "Dosya Ekranı", icon: LayoutDashboard },
  { id: "malzeme", label: "Malzeme Listesi", icon: Package },
  { id: "piyasa", label: "Teklifler", icon: Users },
  { id: "komisyon", label: "Komisyon", icon: UserCheck },
  {
    id: "tasinir",
    label: "Taşınır & Ambar",
    icon: Warehouse,
    visibleFor: ["Mal"],
  },
  { id: "belgeler", label: "Belgeler", icon: FileText, beta: true },
  { id: "notlar", label: "Notlar", icon: MessageSquare },
  { id: "eksikler", label: "Eksikler", icon: AlertTriangle },
  { id: "detay", label: "Dosya Detayı", icon: SlidersHorizontal },
] as const;

export function getVisibleV2Tabs(tur: DosyaAlimTuru): readonly V2TabItem[] {
  return V2_TABS.filter(
    (tab) => !tab.visibleFor || tab.visibleFor.includes(tur),
  );
}

export interface PiyasaSubTabItem {
  id: PiyasaSubTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  requiresWinner?: boolean;
}

export const PIYASA_SUB_TABS: readonly PiyasaSubTabItem[] = [
  { id: "firms", label: "İstekli Firmalar", icon: Building2 },
  { id: "matrix", label: "Teklif Girişi", icon: Table },
  {
    id: "sozlesme",
    label: "Sipariş & Sözleşme",
    icon: FileSignature,
    requiresWinner: true,
  },
  {
    id: "kabul",
    label: "Kabul Tutanakları",
    icon: ShieldCheck,
    requiresWinner: true,
  },
  {
    id: "odeme",
    label: "Hakediş & Ödeme",
    icon: CreditCard,
    requiresWinner: true,
  },
] as const;

export const STAGE_LABELS = [
  { s: 1, short: "1. Hazırlık", label: "Hazırlık & İhtiyaç" },
  { s: 2, short: "2. Piyasa", label: "Piyasa Araştırma" },
  { s: 3, short: "3. Sipariş", label: "Sipariş & Teslim" },
  { s: 4, short: "4. Kabul", label: "Kabul & Ödeme" },
] as const;
