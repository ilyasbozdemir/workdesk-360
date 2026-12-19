// Bu dosya electron-vite (dev/build) tarafından src/renderer/src/routes/*.routes.ts(x) dosyalarından otomatik üretilir.
// Yeni bir *.routes.ts dosyası eklediğinizde elle düzenlemeniz gerekmez.

import { dashboardRoutes as routeGroup0 } from './dashboard.routes'
import { dosyaSubScreenRoutes as routeGroup1 } from './dosya.routes'
import { dosyalarRoutes as routeGroup2 } from './dosyalar.routes'
import { modullerRoutes as routeGroup3 } from './moduller.routes'
import { sablonlarRoutes as routeGroup4 } from './sablonlar.routes'
import { sistemRoutes as routeGroup5 } from './sistem.routes'
import { tanimlarRoutes as routeGroup6 } from './tanimlar.routes'

export const allTanstackRoutes = [
  ...routeGroup0,
  ...routeGroup1,
  ...routeGroup2,
  ...routeGroup3,
  ...routeGroup4,
  ...routeGroup5,
  ...routeGroup6
] as const
