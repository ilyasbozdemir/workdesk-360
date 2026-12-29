import React from "react";
import type { ClosingViewMode } from "../index.utils";
import { ClosingGridView } from "./ClosingGridView";
import { ClosingListView } from "./ClosingListView";
import { ClosingTableView, type ClosingViewProps } from "./ClosingTableView";
import { ClosingViewContext, useClosingView } from "./closingViewContext";

function ClosingViewContent(): React.JSX.Element {
  const { viewMode, viewProps } = useClosingView();

  switch (viewMode) {
    case "grid":
      return <ClosingGridView {...viewProps} />;
    case "list":
      return <ClosingListView {...viewProps} />;
    case "table":
    default:
      return <ClosingTableView {...viewProps} />;
  }
}

export interface ClosingViewProviderProps {
  viewMode: ClosingViewMode;
  viewProps: ClosingViewProps;
  children?: React.ReactNode;
}

export function ClosingViewProvider({
  viewMode,
  viewProps,
  children,
}: ClosingViewProviderProps): React.JSX.Element {
  return (
    <ClosingViewContext.Provider value={{ viewMode, viewProps }}>
      {children ?? <ClosingViewContent />}
    </ClosingViewContext.Provider>
  );
}
