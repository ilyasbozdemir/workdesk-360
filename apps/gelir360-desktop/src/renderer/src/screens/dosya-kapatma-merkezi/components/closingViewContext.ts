import { createContext, useContext } from "react";
import type { ClosingViewMode } from "../index.utils";
import type { ClosingViewProps } from "./ClosingTableView";

export interface ClosingViewContextValue {
  viewMode: ClosingViewMode;
  viewProps: ClosingViewProps;
}

export const ClosingViewContext =
  createContext<ClosingViewContextValue | null>(null);

export function useClosingView(): ClosingViewContextValue {
  const ctx = useContext(ClosingViewContext);
  if (!ctx) {
    throw new Error("useClosingView must be used within ClosingViewProvider");
  }
  return ctx;
}
