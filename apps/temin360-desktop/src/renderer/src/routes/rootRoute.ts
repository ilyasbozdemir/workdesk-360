import { createRootRoute } from "@tanstack/react-router";
import { screenwrapper } from "../components/layout/screenwrapper";

export const rootRoute = createRootRoute({
  component: screenwrapper,
});
