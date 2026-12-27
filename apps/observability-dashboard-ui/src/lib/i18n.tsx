import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { turkish } from './translations';

export type Locale = 'tr' | 'en';
export function resolveLocale(value: string | null): Locale { return value === 'en' ? 'en' : 'tr'; }
export function translate<T>(value: T, locale: Locale): T {
  if (typeof value !== 'string' || locale === 'en') return value;
  const trimmed = value.trim();
  const exact = turkish[trimmed];
  if (exact) return value.replace(trimmed, exact) as T;
  const patterns: [RegExp, (match: RegExpMatchArray) => string][] = [
    [/^(\d+) minutes ago$/, m => `${m[1]} dakika önce`],
    [/^(\d+) min ago$/, m => `${m[1]} dk önce`],
    [/^(\d+) messages need a closer look$/, m => `${m[1]} mesajın incelenmesi gerekiyor`],
    [/^(\d+) messages$/, m => `${m[1]} mesaj`],
    [/^(\d+) signals$/, m => `${m[1]} sinyal`],
    [/^Day (\d+)$/, m => `${m[1]}. gün`],
    [/^Demo operation activity · (.+)$/, m => `Demo işlem etkinliği · ${translate(m[1] ?? '', locale)}`],
    [/^View (.+)$/, m => `${m[1]} ayrıntılarını gör`],
    [/^Timeline (.+)$/, m => `${m[1]} zaman çizelgesi`],
  ];
  for (const [pattern, render] of patterns) { const match = trimmed.match(pattern); if (match) return value.replace(trimmed, render(match)) as T; }
  return value;
}
const LocaleContext = createContext({ locale: 'tr' as Locale, setLocale: (_locale: Locale) => {} });
export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, updateLocale] = useState<Locale>('tr');
  useEffect(() => { try { updateLocale(resolveLocale(localStorage.getItem('paket-locale'))); } catch { /* Storage can be blocked; the session still works. */ } }, []);
  const setLocale = (next: Locale) => { updateLocale(next); try { localStorage.setItem('paket-locale', next); } catch { /* Keep the session preference. */ } };
  return <LocaleContext.Provider value={{ locale, setLocale }}>{children}</LocaleContext.Provider>;
}
export function useTranslation() { const { locale, setLocale } = useContext(LocaleContext); return { locale, setLocale, t: <T,>(value: T) => translate(value, locale), formatNumber: (value: number) => value.toLocaleString(locale === 'tr' ? 'tr-TR' : 'en-US') }; }
