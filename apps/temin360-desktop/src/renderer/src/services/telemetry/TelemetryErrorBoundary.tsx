import React, { Component, type ErrorInfo, type ReactNode } from 'react'
import { getRendererTelemetry } from './rendererTelemetry'

interface Props {
  children: ReactNode
  fallback?: ReactNode
}

interface State {
  hasError: boolean
  message: string
}

/**
 * Uygulama kök ErrorBoundary bileşeni.
 * Yakalanan render hatalarını GlitchTip/PostHog köprüsüne iletir.
 */
export class TelemetryErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: ''
  }

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Beklenmeyen bir arayüz hatası oluştu.'
    }
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    try {
      getRendererTelemetry().captureError(error, {
        code: 'REACT_ERROR_BOUNDARY',
        severity: 'fatal',
        handled: true,
        component: 'TelemetryErrorBoundary',
        screen:
          typeof window !== 'undefined'
            ? window.location.hash.replace(/^#/, '') || window.location.pathname
            : undefined,
        extra: {
          component: errorInfo.componentStack ? 'react-boundary' : 'unknown'
        }
      })
    } catch {
      // Telemetry failure must never mask the UI recovery flow
    }
  }

  private handleReload = (): void => {
    this.setState({ hasError: false, message: '' })
    if (typeof window !== 'undefined') {
      window.location.reload()
    }
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback
      return (
        <div
          style={{
            padding: '24px',
            fontFamily: 'system-ui, -apple-system, sans-serif',
            maxWidth: '520px',
            margin: '80px auto',
            borderRadius: '12px',
            border: '1px solid #fecdd3',
            background: '#fff1f2',
            color: '#881337'
          }}
        >
          <h2 style={{ margin: '0 0 8px', fontSize: '18px' }}>
            Uygulama beklenmeyen bir hatayla karşılaştı
          </h2>
          <p style={{ margin: '0 0 16px', fontSize: '13px', lineHeight: 1.5 }}>
            Teknik hata bilgisi kişisel ve kurumsal verilerden arındırılarak kaydedildi. Uygulamayı
            yeniden yükleyerek devam edebilirsiniz.
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              border: 'none',
              background: '#be123c',
              color: '#fff',
              cursor: 'pointer',
              fontSize: '13px',
              fontWeight: 600
            }}
          >
            Yeniden Yükle
          </button>
        </div>
      )
    }

    return this.props.children
  }
}
