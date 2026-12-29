/**
 * @module renderer/services/telemetry/rendererTelemetry
 * Renderer Process merkezi telemetry köprüsü.
 * - Doğrudan PostHog / GlitchTip SDK import etmez.
 * - Node.js erişimi gerektirmez; yalnızca Preload whitelist üzerinden `window.api.telemetry` kullanır.
 * - Window hatalarını (onerror / unhandledrejection) yakalar.
 * - Operation Tracking ve correlationId üretimini yönetir.
 */

import {
  DEFAULT_SENSITIVE_SCREENS,
  createTelemetryConfig,
  TelemetryService,
  type IErrorTracker,
  type IEventTracker,
  type TelemetryConsentSettings,
  type TelemetryErrorPayload,
  type TelemetryEventPayload,
  type TelemetryStatusSnapshot
} from '../../../../shared/telemetry'

function getBridge() {
  if (typeof window === 'undefined') return undefined
  return window.api?.telemetry
}

class IpcEventTracker implements IEventTracker {
  public readonly name = 'ipc-posthog-bridge'
  public isEnabled(): boolean {
    return Boolean(getBridge()?.trackEvent)
  }
  public capture(event: TelemetryEventPayload): void {
    try {
      void getBridge()?.trackEvent({
        event: event.event,
        properties: event.properties,
        correlation: event.correlation
      })
    } catch {
      // Never throw into renderer UI
    }
  }
  public async flush(): Promise<void> {
    try {
      await getBridge()?.flush()
    } catch {
      // ignore
    }
  }
  public async shutdown(): Promise<void> {
    await this.flush()
  }
}

class IpcErrorTracker implements IErrorTracker {
  public readonly name = 'ipc-glitchtip-bridge'
  public isEnabled(): boolean {
    return Boolean(getBridge()?.captureError)
  }
  public captureError(error: TelemetryErrorPayload): void {
    try {
      void getBridge()?.captureError({ ...error } as Record<string, unknown>)
    } catch {
      // Never throw into renderer UI
    }
  }
  public async flush(): Promise<void> {
    try {
      await getBridge()?.flush()
    } catch {
      // ignore
    }
  }
  public async shutdown(): Promise<void> {
    await this.flush()
  }
}

let rendererService: TelemetryService | null = null
let globalListenersInstalled = false

export function initRendererTelemetry(): TelemetryService {
  if (rendererService) return rendererService

  const config = createTelemetryConfig({
    env: {
      MONITORING_ENABLED: 'true',
      MONITORING_ENVIRONMENT: import.meta.env.MODE === 'production' ? 'production' : 'development'
    },
    appName: 'temin360-desktop',
    appVersion: 'renderer',
    installationId: 'ipc-managed',
    isPackaged: import.meta.env.MODE === 'production',
    overrides: {
      enabled: true,
      allowAutocapture: false,
      allowSessionReplay: false,
      sensitiveScreens: [...DEFAULT_SENSITIVE_SCREENS]
    }
  })

  rendererService = new TelemetryService({
    config,
    processType: 'renderer',
    eventTracker: new IpcEventTracker(),
    errorTracker: new IpcErrorTracker()
  })

  installRendererGlobalErrorHooks()
  return rendererService
}

function installRendererGlobalErrorHooks(): void {
  if (globalListenersInstalled || typeof window === 'undefined') return
  globalListenersInstalled = true

  window.addEventListener('error', (event) => {
    try {
      getRendererTelemetry().captureError(event.error || event.message, {
        code: 'RENDERER_UNCAUGHT_ERROR',
        severity: 'error',
        handled: false,
        processType: 'renderer',
        screen: window.location.hash.replace(/^#/, '') || window.location.pathname
      })
    } catch {
      // ignore
    }
  })

  window.addEventListener('unhandledrejection', (event) => {
    try {
      getRendererTelemetry().captureError(event.reason, {
        code: 'RENDERER_UNHANDLED_REJECTION',
        severity: 'error',
        handled: false,
        processType: 'renderer',
        screen: window.location.hash.replace(/^#/, '') || window.location.pathname
      })
    } catch {
      // ignore
    }
  })
}

export function getRendererTelemetry(): TelemetryService {
  if (!rendererService) {
    return initRendererTelemetry()
  }
  return rendererService
}

export async function getRendererTelemetryStatus(): Promise<TelemetryStatusSnapshot | null> {
  try {
    return ((await getBridge()?.getStatus()) as TelemetryStatusSnapshot | undefined) ?? null
  } catch {
    return null
  }
}

export async function setRendererTelemetryConsent(
  consent: Partial<TelemetryConsentSettings>
): Promise<TelemetryStatusSnapshot | null> {
  getRendererTelemetry().updateConsent(consent)
  try {
    return ((await getBridge()?.setConsent(consent)) as TelemetryStatusSnapshot | undefined) ?? null
  } catch {
    return null
  }
}

export function trackScreenView(pathname: string): void {
  getRendererTelemetry().trackEvent('screen.viewed', {
    screen: pathname
  })
}

export function trackButtonClick(
  buttonId: string,
  options?: { screen?: string; component?: string; featureName?: string }
): void {
  getRendererTelemetry().trackEvent('ui.button_clicked', {
    buttonId,
    screen: options?.screen,
    component: options?.component,
    featureName: options?.featureName
  })
}

export function trackFeatureUsed(
  featureName: string,
  options?: { screen?: string; component?: string; featureCategory?: string }
): void {
  getRendererTelemetry().trackEvent('feature.used', {
    featureName,
    screen: options?.screen,
    component: options?.component,
    featureCategory: options?.featureCategory
  })
}

export function trackModalLifecycle(
  modalId: string,
  action: 'opened' | 'closed',
  options?: { screen?: string; component?: string }
): void {
  getRendererTelemetry().trackEvent(action === 'opened' ? 'ui.modal_opened' : 'ui.modal_closed', {
    modalId,
    screen: options?.screen,
    component: options?.component
  })
}

export function trackFormSubmitted(
  formId: string,
  options?: { screen?: string; component?: string; success?: boolean }
): void {
  getRendererTelemetry().trackEvent('ui.form_submitted', {
    formId,
    screen: options?.screen,
    component: options?.component,
    success: options?.success
  })
}
