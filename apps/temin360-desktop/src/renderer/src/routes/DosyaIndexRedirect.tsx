import React from "react";
import { Navigate } from "@tanstack/react-router";
import { APP_ROUTES } from "../constants/routeConstants";

export function DosyaIndexRedirect(): React.ReactElement {
  return <Navigate to={APP_ROUTES.DOSYA_DETAY} replace />;
}
