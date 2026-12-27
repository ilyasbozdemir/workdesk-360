import React, { useState } from 'react'
import { CheckCircle, ExternalLink, FileJson, HelpCircle, Image as ImageIcon, LogIn, RefreshCw } from 'lucide-react'
import { Button } from '../Button'
import { Input } from '../Input'
import { SecretInput } from './SecretInput'
import type { GoogleDriveState } from './useGoogleDrive'
import gdriveClientSecretGuide from '../../../assets/gdrive-client-secret-guide.png'

const labelCls = 'text-[10px] font-bold text-slate-600 dark:text-slate-400 uppercase tracking-wider'

/** 1. Yöntem: Google Cloud API (Client ID & Secret + Refresh Token) */
export function ApiAuthPanel({ gd }: { gd: GoogleDriveState }): React.JSX.Element {
  const [showOAuthGuide, setShowOAuthGuide] = useState(false)
  const [showClientGuide, setShowClientGuide] = useState(false)
  const [showJsonPaste, setShowJsonPaste] = useState(false)
  const [rawJsonInput, setRawJsonInput] = useState('')
  return (
    <div className="space-y-3 p-3.5 bg-white/70 dark:bg-slate-900/70 rounded-xl border border-blue-200/70 dark:border-blue-900/50">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
        <div className="space-y-0.5">
          <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
            Özel API İstemcisi Bilgileri
          </span>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            Google Cloud Console → Credentials bölümünden indirdiğiniz{' '}
            <code className="font-mono font-semibold text-slate-700 dark:text-slate-300">
              client_secret.json
            </code>{' '}
            dosyasını yükleyin veya Client ID / Secret değerlerini yapıştırın.{' '}
            <a
              href="https://console.cloud.google.com/apis/credentials"
              target="_blank"
              rel="noreferrer"
              className="text-blue-600 dark:text-blue-400 font-semibold hover:underline inline-flex items-center gap-0.5"
            >
              Credentials sayfasını aç <ExternalLink size={10} />
            </a>
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={() => setShowClientGuide((v) => !v)}
            title="Google Cloud Console'dan Client ID, Client Secret ve client_secret.json nereden alınır?"
            className={`cursor-pointer text-[11px] font-bold flex items-center gap-1 px-2.5 py-1.5 rounded-lg border shadow-2xs transition-colors ${
              showClientGuide
                ? 'text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 border-indigo-300 dark:border-indigo-700'
                : 'text-slate-600 dark:text-slate-300 hover:text-indigo-700 dark:hover:text-indigo-300 bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700'
            }`}
          >
            <ImageIcon size={14} />
            <span>Nereden Alınır?</span>
          </button>
          <button
            type="button"
            onClick={() => setShowJsonPaste((v) => !v)}
            className="cursor-pointer text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-300 flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 shadow-2xs transition-colors"
          >
            <FileJson size={14} />
            <span>JSON Yapıştır</span>
          </button>
          <label className="cursor-pointer text-[11px] font-bold text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 flex items-center gap-1.5 bg-blue-50 dark:bg-blue-950/60 px-3 py-1.5 rounded-lg border border-blue-200 dark:border-blue-800 shadow-2xs transition-colors">
            <FileJson size={14} />
            <span>client_secret.json Yükle</span>
            <input
              type="file"
              accept=".json"
              onChange={gd.handleImportClientJson}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {showClientGuide && (
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-indigo-200/80 dark:border-indigo-900/60 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-0.5">
              <div className="text-[11px] font-bold text-indigo-800 dark:text-indigo-300 flex items-center gap-1.5">
                <ImageIcon size={13} />
                <span>Google Cloud Console → Hangi Bilgi Nereye Yazılır?</span>
              </div>
              <p className="text-[10px] text-slate-600 dark:text-slate-400 leading-snug">
                Örnek görseldeki hassas bilgiler gizlenmiştir.{' '}
                <strong>1</strong> numaralı <strong>Client ID</strong> ve <strong>2</strong>{' '}
                numaralı <strong>Client Secret</strong> değerlerini aşağıdaki alanlara yazabilir
                ya da en kolayı <strong>3</strong> numaralı indirme simgesinden aldığınız{' '}
                <code className="font-mono font-semibold">client_secret.json</code> dosyasını
                doğrudan yükleyebilirsiniz.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowClientGuide(false)}
              className="cursor-pointer text-[10px] font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 px-1.5 py-0.5 rounded shrink-0"
            >
              Gizle
            </button>
          </div>
          <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800 bg-white">
            <img
              src={gdriveClientSecretGuide}
              alt="Google Cloud Console OAuth 2.0 Client ID, Client Secret ve client_secret.json indirme rehberi"
              className="w-full h-auto block"
            />
          </div>
        </div>
      )}

      {showJsonPaste && (
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-bold text-slate-700 dark:text-slate-200">
              Dosya yüklemek yerine JSON içeriğini doğrudan yapıştırın:
            </span>
          </div>
          <textarea
            rows={4}
            value={rawJsonInput}
            onChange={(e) => setRawJsonInput(e.target.value)}
            placeholder={
              '{"installed":{"client_id":"...apps.googleusercontent.com","client_secret":"GOCSPX-..."}}'
            }
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2 text-[11px] font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] text-slate-500 dark:text-slate-400">
              Hem <code>installed</code> hem <code>web</code> JSON formatı desteklenir.
            </span>
            <Button
              type="button"
              onClick={() => {
                if (gd.handleParseClientJsonText(rawJsonInput)) {
                  setRawJsonInput('')
                  setShowJsonPaste(false)
                }
              }}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-1 px-3 rounded-lg text-[11px]"
            >
              JSON&apos;dan Aktar
            </Button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1">
          <label className={labelCls}>Client ID</label>
          <Input
            type="text"
            placeholder="...apps.googleusercontent.com"
            value={gd.clientId}
            onChange={(e) => gd.setClientId(e.target.value)}
            className="bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-[11px] font-mono"
          />
        </div>
        <div className="space-y-1">
          <label className={labelCls}>Client Secret</label>
          <SecretInput
            placeholder="GOCSPX-..."
            value={gd.clientSecret}
            onChange={gd.setClientSecret}
            className="text-[11px]"
          />
        </div>
      </div>

      {/* TEK TIKLA GOOGLE İLE OTURUM AÇ & BAĞLAN (BİRİNCİL VE ÖNERİLEN) */}
      <div className="p-3.5 bg-gradient-to-r from-blue-50 via-indigo-50 to-emerald-50 dark:from-blue-950/40 dark:via-indigo-950/40 dark:to-emerald-950/40 border border-blue-200 dark:border-blue-800/60 rounded-xl space-y-2">
        <Button
          type="button"
          onClick={gd.handleStartGoogleOAuth}
          disabled={gd.isAuthenticating || !gd.clientId || !gd.clientSecret}
          className="w-full bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-600 hover:from-blue-700 hover:to-emerald-700 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 text-xs shadow-md hover:shadow-lg transition-all cursor-pointer"
        >
          {gd.isAuthenticating ? (
            <>
              <RefreshCw size={15} className="animate-spin" />
              <span>Google Girişi Bekleniyor (Tarayıcınızı Kontrol Edin)...</span>
            </>
          ) : (
            <>
              <LogIn size={15} />
              <span>Google Hesabı ile Oturum Aç & Yetkilendir (Tek Tıkla Kalıcı)</span>
            </>
          )}
        </Button>
        <p className="text-[10px] text-center text-slate-600 dark:text-slate-400 leading-snug">
          ✨ <strong>24 saat sınırı yok:</strong> Butona tıkladığınızda tarayıcınız açılır; Google
          hesabınıza onay verdiğinizde kalıcı yetki otomatik alınır ve yedekleme butonları anında
          aktif olur.
        </p>
      </div>

      {/* GELİŞMİŞ / MANUEL REFRESH TOKEN OPSİYONU */}
      <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2.5">
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label className={`${labelCls} flex items-center gap-1`}>
              <RefreshCw size={11} className="text-emerald-500" />
              Alternatif: Manuel Refresh Token (Opsiyonel)
            </label>
            {gd.refreshToken && (
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center gap-1">
                <CheckCircle size={10} /> Tanımlı
              </span>
            )}
          </div>
          <Input
            type="password"
            placeholder="1//04wKn... (OAuth Playground'dan kendi client'ınızla üretilen refresh token)"
            value={gd.refreshToken}
            onChange={(e) => gd.setRefreshToken(e.target.value)}
            className="bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-[11px] font-mono"
          />
          <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
            Refresh Token (<code>1//...</code>) tek başına çalışmaz; üstteki{' '}
            <strong>Client ID</strong> ve <strong>Client Secret</strong> alanları dolu olmalıdır.
            Tek tıkla Google girişini kullanırsanız bu alanı elle doldurmanıza gerek kalmaz.
          </p>
        </div>

        <div className="flex items-center justify-between pt-0.5 gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={gd.handleOpenGoogleAuth}
              className="text-[10px] text-blue-600 dark:text-blue-400 font-bold hover:underline flex items-center gap-1 truncate"
            >
              <ExternalLink size={11} /> OAuth Playground ile Manuel Kod Üretme Rehberi
            </button>
            <button
              type="button"
              onClick={() => setShowOAuthGuide((v) => !v)}
              title="Adım adım OAuth Playground rehberini göster"
              aria-label="OAuth Playground rehberi"
              className="text-blue-500 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 p-0.5 rounded-full hover:bg-blue-50 dark:hover:bg-blue-950/60 transition-colors shrink-0 cursor-pointer"
            >
              <HelpCircle size={13} />
            </button>
          </div>
          <Button
            type="button"
            onClick={gd.handleSaveApiSettings}
            className="bg-slate-800 hover:bg-slate-900 dark:bg-slate-700 dark:hover:bg-slate-600 text-white font-bold py-1.5 px-3 rounded-lg flex items-center gap-1.5 text-[11px] transition-all shrink-0"
          >
            <CheckCircle size={13} />
            <span>API Bilgilerini Kaydet</span>
          </Button>
        </div>

        {showOAuthGuide && (
          <div className="p-3 rounded-lg bg-blue-50/90 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800/70 text-[11px] text-slate-700 dark:text-slate-200 space-y-1.5 leading-relaxed">
            <div className="font-bold text-blue-800 dark:text-blue-300 flex items-center gap-1.5">
              <HelpCircle size={13} />
              <span>OAuth Playground Adımları</span>
            </div>
            <ol className="list-decimal list-inside space-y-1 text-[10.5px]">
              <li>
                Sağ üstteki <strong>⚙️ (OAuth 2.0 configuration)</strong> simgesine tıklayın,{' '}
                <strong>Use your own OAuth credentials</strong> kutusunu işaretleyip kendi{' '}
                <strong>Client ID</strong> ve <strong>Client Secret</strong> değerlerinizi girin.
              </li>
              <li>
                Sol listeden <strong>Drive API v3</strong> başlığını açın ve{' '}
                <code className="px-1 py-0.5 rounded bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-700 font-mono text-[10px] font-bold text-blue-700 dark:text-blue-300">
                  https://www.googleapis.com/auth/drive.file
                </code>{' '}
                yetkisini seçin.
              </li>
              <li>
                <strong>Authorize APIs</strong> butonuna tıklayıp Google hesabınızla onay verin.
              </li>
              <li>
                <strong>Exchange authorization code for tokens</strong> butonuna basın ve oluşan{' '}
                <strong>Refresh token</strong> (<code>1//...</code>) değerini yukarıdaki kutuya
                yapıştırıp <strong>API Bilgilerini Kaydet</strong> deyin.
              </li>
            </ol>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 pt-0.5">
              Not: Diğer seçenekler (<code>drive.appdata</code>, <code>drive.readonly</code> vb.)
              gerekli değildir; uygulama yalnızca kendi oluşturduğu yedeklere erişmek için{' '}
              <code>drive.file</code> kapsamını kullanır.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
