import type { MuhasebeApi } from '../../preload'

declare global {
  interface Window {
    muhasebeApi: MuhasebeApi
  }
}

export {}
