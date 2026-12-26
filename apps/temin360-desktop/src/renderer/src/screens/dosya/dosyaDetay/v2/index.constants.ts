import type React from "react";
import {
  Activity,
  Building2,
  CreditCard,
  FileSignature,
  FileText,
  GitFork,
  LayoutDashboard,
  MessageSquare,
  Package,
  ShieldCheck,
  SlidersHorizontal,
  Table,
  UserCheck,
  Users,
} from "lucide-react";
import type { PiyasaSubTab, V2Tab } from "./index.types";

export interface V2TabItem {
  id: V2Tab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  beta?: boolean;
}

export const V2_TABS: readonly V2TabItem[] = [
  { id: "ozet", label: "Aktif Dosya", icon: LayoutDashboard },
  { id: "surec", label: "Gösterge Paneli", icon: Activity },
  { id: "malzeme", label: "Malzeme Listesi", icon: Package },
  { id: "piyasa", label: "Teklifler", icon: Users },
  { id: "komisyon", label: "Komisyon", icon: UserCheck, beta: true },
  { id: "rota", label: "Rota Ayarları", icon: GitFork, beta: true },
  { id: "belgeler", label: "Belgeler", icon: FileText, beta: true },
  { id: "notlar", label: "Notlar", icon: MessageSquare },
  { id: "detay", label: "Dosya Detayı", icon: SlidersHorizontal },
] as const;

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
