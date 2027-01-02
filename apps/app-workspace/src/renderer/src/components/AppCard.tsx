import React from 'react'
import {
  AppManifest,
  AppCategory
} from '@worksuite-360/contracts'
import {
  Scale,
  Landmark,
  Files,
  GitPullRequest,
  MapPin,
  Users,
  FileText,
  Archive,
  LayoutGrid,
  Play,
  Clock,
  Info,
  ExternalLink,
  Download
} from 'lucide-react'
import { RealAppStatus, canLaunch } from '../detection.js'

interface AppCardProps {
  manifest: AppManifest
  realStatus?: RealAppStatus
  onInspect: (manifest: AppManifest) => void
  onLaunch: (manifest: AppManifest) => void
}

function getCategoryMeta(cat: AppCategory): {
  icon: React.ReactNode
  accent: string
  tileBg: string
} {
  switch (cat) {
    case 'procurement':
      return {
        icon: <Scale size={22} className="text-amber-500" />,
        accent: '#f59e0b',
        tileBg: 'rgba(245, 158, 11, 0.12)'
      }
    case 'finance':
      return {
        icon: <Landmark size={22} className="text-emerald-600 dark:text-emerald-400" />,
        accent: '#10b981',
        tileBg: 'rgba(16, 185, 129, 0.12)'
      }
    case 'file-management':
      return {
        icon: <Files size={22} className="text-sky-500" />,
        accent: '#0ea5e9',
        tileBg: 'rgba(14, 165, 233, 0.12)'
      }
    case 'workflow':
      return {
        icon: <GitPullRequest size={22} className="text-purple-500" />,
        accent: '#8b5cf6',
        tileBg: 'rgba(139, 92, 246, 0.12)'
      }
    case 'gis':
      return {
        icon: <MapPin size={22} className="text-emerald-500" />,
        accent: '#10b981',
        tileBg: 'rgba(16, 185, 129, 0.12)'
      }
    case 'hr':
      return {
        icon: <Users size={22} className="text-rose-500" />,
        accent: '#f43f5e',
        tileBg: 'rgba(244, 63, 94, 0.12)'
      }
    case 'document':
      return {
        icon: <FileText size={22} className="text-blue-500" />,
        accent: '#3b82f6',
        tileBg: 'rgba(59, 130, 246, 0.12)'
      }
    case 'archive':
      return {
        icon: <Archive size={22} className="text-teal-500" />,
        accent: '#14b8a6',
        tileBg: 'rgba(20, 184, 166, 0.12)'
      }
    case 'system':
    default:
      return {
        icon: <LayoutGrid size={22} className="text-indigo-500" />,
        accent: '#6366f1',
        tileBg: 'rgba(99, 102, 241, 0.12)'
      }
  }
}

export const AppCard: React.FC<AppCardProps> = ({ manifest, realStatus, onInspect, onLaunch }) => {
  const isInstalled = realStatus ? canLaunch(realStatus) : manifest.installState === 'installed'
  const isDevSource = realStatus
    ? !!realStatus.isDevSource || (!realStatus.installed && canLaunch(realStatus))
    : false
  const catMeta = getCategoryMeta(manifest.category)

  const handleDownloadInstall = () => {
    if (manifest.websiteUrl || manifest.repositoryUrl) {
      const url = manifest.websiteUrl || `${manifest.repositoryUrl}/releases`
      window.open(url, '_blank')
    }
  }

  return (
    <div
      style={{
        backgroundColor: 'var(--theme-card-bg)',
        borderColor: 'var(--theme-card-border)'
      }}
      className="app-card-surface rounded-2xl border flex flex-col justify-between backdrop-blur-md relative overflow-hidden group"
    >
      {/* Subtle category accent bar */}
      <div
        className="h-[3px] w-full opacity-80 group-hover:opacity-100 transition-opacity"
        style={{ backgroundColor: catMeta.accent }}
      />

      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Top Header: Icon + Name + Badges */}
          <div className="flex items-start justify-between gap-2.5 mb-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                style={{
                  backgroundColor: catMeta.tileBg,
                  borderColor: 'transparent'
                }}
                className="w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105"
              >
                {catMeta.icon}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3
                    className="font-bold text-[15px] leading-tight truncate"
                    style={{ color: 'var(--theme-text-100)' }}
                  >
                    {manifest.name}
                  </h3>
                  <span
                    style={{
                      backgroundColor: 'var(--theme-bg-300)',
                      color: 'var(--theme-text-200)'
                    }}
                    className="text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0"
                  >
                    v{manifest.version}
                  </span>
                </div>
                <p
                  className="text-[11px] font-medium mt-0.5 truncate"
                  style={{ color: 'var(--theme-text-200)' }}
                >
                  {manifest.summary}
                </p>
              </div>
            </div>

            {/* Status Badge */}
            {isInstalled ? (
              <span
                style={{
                  backgroundColor: 'var(--theme-badge-installed-bg)',
                  color: 'var(--theme-badge-installed-text)',
                  borderColor: 'var(--theme-badge-installed-border)'
                }}
                className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 flex items-center gap-1.5"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                {isDevSource ? 'Geliştirici Modu (Dev)' : 'Yüklü / Hazır'}
              </span>
            ) : manifest.installState === 'planned' ? (
              <span
                style={{
                  backgroundColor: 'var(--theme-badge-planned-bg)',
                  color: 'var(--theme-badge-planned-text)',
                  borderColor: 'var(--theme-badge-planned-border)'
                }}
                className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 flex items-center gap-1"
              >
                <Clock size={11} />
                Planlandı
              </span>
            ) : (
              <span
                style={{
                  backgroundColor: 'var(--theme-badge-planned-bg)',
                  color: 'var(--theme-badge-planned-text)',
                  borderColor: 'var(--theme-badge-planned-border)'
                }}
                className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full border shrink-0 flex items-center gap-1"
              >
                <Download size={11} className="text-sky-500" />
                İndirilebilir
              </span>
            )}
          </div>

          {/* Description */}
          <p
            className="text-xs leading-relaxed mb-4 line-clamp-3"
            style={{ color: 'var(--theme-text-200)' }}
          >
            {manifest.description}
          </p>

          {/* Modules Section */}
          {manifest.modules.length > 0 && (
            <div className="mb-4">
              <span
                className="text-[10px] font-semibold uppercase tracking-wider block mb-1.5"
                style={{ color: 'var(--theme-text-200)' }}
              >
                Öne Çıkan Modüller
              </span>
              <div className="flex flex-wrap gap-1.5">
                {manifest.modules.map((m, idx) => (
                  <span
                    key={idx}
                    style={{
                      backgroundColor: 'var(--theme-bg-100)',
                      color: 'var(--theme-text-100)',
                      borderColor: 'var(--theme-border-100)'
                    }}
                    className="text-[11px] px-2 py-0.5 rounded-md border font-normal"
                  >
                    {m}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer & Actions */}
        <div
          style={{
            borderTop: '1px solid var(--theme-border-100)'
          }}
          className="pt-3 mt-1 flex items-center justify-between gap-2"
        >
          <button
            onClick={() => onInspect(manifest)}
            style={{
              backgroundColor: 'transparent',
              color: 'var(--theme-text-200)'
            }}
            className="text-xs flex items-center gap-1.5 py-1 px-2 -ml-2 rounded-lg hover:bg-black/5 dark:hover:bg-white/5 hover:text-blue-600 dark:hover:text-sky-400 transition-colors"
          >
            <Info size={14} />
            <span>Manifesto</span>
          </button>

          <div className="flex items-center gap-1.5">
            {manifest.websiteUrl && (
              <a
                href={manifest.websiteUrl}
                target="_blank"
                rel="noreferrer"
                style={{
                  borderColor: 'var(--theme-border-100)',
                  color: 'var(--theme-text-200)'
                }}
                className="p-1.5 rounded-lg border hover:text-blue-600 dark:hover:text-sky-400 hover:border-blue-500/50 transition-colors"
                title="Resmi Web Sitesi / Rehber"
              >
                <ExternalLink size={14} />
              </a>
            )}

            {isInstalled ? (
              <button
                onClick={() => onLaunch(manifest)}
                style={{
                  backgroundColor: 'var(--theme-primary)',
                  color: '#ffffff'
                }}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 hover:brightness-110 active:scale-[0.98] shadow-sm transition-all"
              >
                <Play size={13} fill="currentColor" />
                <span>Başlat</span>
              </button>
            ) : manifest.installState === 'planned' ? (
              <button
                disabled
                style={{
                  backgroundColor: 'var(--theme-bg-300)',
                  color: 'var(--theme-text-200)'
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium cursor-not-allowed opacity-75"
                title="Bu uygulama henüz bağımsız kurulabilir durumda değildir."
              >
                Kuruluma Hazır Değil
              </button>
            ) : (
              <button
                onClick={handleDownloadInstall}
                style={{
                  backgroundColor: 'var(--theme-bg-200)',
                  color: 'var(--theme-text-100)',
                  borderColor: 'var(--theme-border-100)'
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold border flex items-center gap-1.5 hover:bg-blue-600 hover:text-white hover:border-blue-600 active:scale-[0.98] transition-all shadow-2xs"
                title="Uygulama indirme veya kurulum sayfasına git"
              >
                <Download size={13} />
                <span>İndir &amp; Kur</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
