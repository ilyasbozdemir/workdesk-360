import type React from 'react'
import { createHashHistory, createRouter } from '@tanstack/react-router'
import { DT_EDITION_BLOCKED_ROUTES, IS_DT_EDITION } from '../../../shared/edition'
import { rootRoute } from './rootRoute'
import { DosyaTakipTabFallback } from './dosya.routes'
import { allTanstackRoutes } from './generatedRoutes'

export type RouteScreenComponent = () => React.ReactElement

const blockedRouteSet = new Set<string>(IS_DT_EDITION ? DT_EDITION_BLOCKED_ROUTES : [])

/** Sekme içi render (`SimpleLayout`, `ProcurementWorkspace`) ve sürüm kısıtlamaları için tekil bileşen haritası */
export const routeComponents: Record<string, RouteScreenComponent> = {}
for (const route of allTanstackRoutes) {
  const opts = route.options as {
    path?: string
    component?: RouteScreenComponent
  }
  const path = (route as { path?: string }).path ?? opts.path
  if (!path || blockedRouteSet.has(path)) continue
  if (opts.component) {
    routeComponents[path] = opts.component
  }
}

if (!blockedRouteSet.has('/dosya')) {
  routeComponents['/dosya'] = DosyaTakipTabFallback
}

const routeTree = rootRoute.addChildren(allTanstackRoutes)

const hashHistory = createHashHistory()

export const router = createRouter({
  routeTree,
  history: hashHistory
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
