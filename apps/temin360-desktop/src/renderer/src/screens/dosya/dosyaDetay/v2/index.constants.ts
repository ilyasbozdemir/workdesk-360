import type React from "react";
import {
  CreditCard,
  FileCheck2,
  FileSignature,
  FileText,
  Hammer,
  LayoutDashboard,
  MessageSquare,
  Package,
  SlidersHorizontal,
  Users,
} from "lucide-react";
import type { V2Tab } from "./index.types";

export interface V2TabItem {
  id: V2Tab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  beta?: boolean;
}

export const V2_TABS: readonly V2TabItem[] = [
  { id: "surec", label: "Gösterge Paneli", icon: LayoutDashboard },
  { id: "malzeme", label: "Malzeme Listesi", icon: Package },
  { id: "piyasa", label: "Teklifler", icon: Users },
  { id: "sozlesme", label: "Sözleşme", icon: FileSignature, beta: true },
  { id: "tutanaklar", label: "Tutanaklar", icon: FileCheck2, beta: true },
  { id: "hakedis", label: "Hakediş", icon: Hammer, beta: true },
  { id: "fatura", label: "Fatura ve Ödeme", icon: CreditCard, beta: true },
  { id: "notlar", label: "Notlar", icon: MessageSquare },
  { id: "belgeler", label: "Belgeler", icon: FileText, beta: true },
  { id: "detay", label: "Dosya Detayı", icon: SlidersHorizontal },
] as const;

export const STAGE_LABELS = [
  { s: 1, short: "1. Hazırlık", label: "Hazırlık & İhtiyaç" },
  { s: 2, short: "2. Piyasa", label: "Piyasa Araştırma" },
  { s: 3, short: "3. Sipariş", label: "Sipariş & Teslim" },
  { s: 4, short: "4. Kabul", label: "Kabul & Ödeme" },
] as const;
