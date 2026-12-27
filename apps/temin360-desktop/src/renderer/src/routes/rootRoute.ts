import React from "react";
import { createRootRoute } from "@tanstack/react-router";

const ScreenWrapper = React.lazy(() =>
  import("../components/layout/screenwrapper").then((m) => ({
    default: m.screenwrapper as React.ComponentType,
  }))
);

export const rootRoute = createRootRoute({
  component: function RootRouteComponent(): React.JSX.Element {
    return React.createElement(
      React.Suspense,
      { fallback: null },
      React.createElement(ScreenWrapper)
    );
  },
});
