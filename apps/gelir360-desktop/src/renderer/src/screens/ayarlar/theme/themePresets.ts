export interface ThemePreset {
  name: string
  color: string
  light: string
  dark: string
}

export const THEME_PRESETS: Record<string, ThemePreset> = {
  varsayilan: {
    name: 'Varsayılan (Kırık Beyaz / Koyu)',
    color: 'bg-zinc-800',
    light: '',
    dark: ''
  },
  turkuaz: {
    name: 'Turkuaz',
    color: 'bg-cyan-500',
    light: `--primary-100: #4dd0e1;\n--primary-200: #00bcd4;\n--primary-300: #006064;\n--accent-100: #00acc1;\n--accent-200: #00838f;\n--text-100: #001f20;\n--text-200: #004d40;\n--bg-100: #f4fbfc;\n--bg-200: #e6f6f8;\n--bg-300: #cfeef2;\n--sidebar-bg: #0e292c;\n--sidebar-text: #b2ebf2;\n--sidebar-border: #153e42;\n--sidebar-hover-bg: #153e42;\n--sidebar-hover-text: #ffffff;\n--sidebar-active-bg: rgba(0, 229, 255, 0.15);\n--sidebar-active-text: #00e5ff;\n--sidebar-active-border: rgba(0, 229, 255, 0.25);`,
    dark: `--primary-100: #1b4247;\n--primary-200: #295f66;\n--primary-300: #e0f7fa;\n--accent-100: #00e5ff;\n--accent-200: #00acc1;\n--text-100: #eaf6f7;\n--text-200: #8ecad2;\n--bg-100: #0d1719;\n--bg-200: #142225;\n--bg-300: #1c2e32;\n--sidebar-bg: #0b1416;\n--sidebar-text: #9bb5b8;\n--sidebar-border: #1b363a;\n--sidebar-hover-bg: #1b363a;\n--sidebar-hover-text: #ffffff;\n--sidebar-active-bg: rgba(0, 229, 255, 0.12);\n--sidebar-active-text: #00e5ff;\n--sidebar-active-border: rgba(0, 229, 255, 0.2);`
  },
  kirmizi: {
    name: 'Zarif Kırmızı',
    color: 'bg-red-600',
    light: `--primary-100: #ef9a9a;\n--primary-200: #e57373;\n--primary-300: #b71c1c;\n--accent-100: #f44336;\n--accent-200: #d32f2f;\n--text-100: #1a0909;\n--text-200: #5d4037;\n--bg-100: #fcf5f5;\n--bg-200: #f8ebeb;\n--bg-300: #f2dada;\n--sidebar-bg: #2a0c0c;\n--sidebar-text: #ffdad6;\n--sidebar-border: #421515;\n--sidebar-hover-bg: #421515;\n--sidebar-hover-text: #ffffff;\n--sidebar-active-bg: rgba(255, 137, 122, 0.15);\n--sidebar-active-text: #ff897a;\n--sidebar-active-border: rgba(255, 137, 122, 0.25);`,
    dark: `--primary-100: #452424;\n--primary-200: #663434;\n--primary-300: #ffdad6;\n--accent-100: #ff897a;\n--accent-200: #ba1a1a;\n--text-100: #f7ecec;\n--text-200: #c9a7a7;\n--bg-100: #170e0e;\n--bg-200: #211515;\n--bg-300: #2b1c1c;\n--sidebar-bg: #130b0b;\n--sidebar-text: #b8a3a2;\n--sidebar-border: #3d2020;\n--sidebar-hover-bg: #3d2020;\n--sidebar-hover-text: #ffffff;\n--sidebar-active-bg: rgba(255, 137, 122, 0.12);\n--sidebar-active-text: #ff897a;\n--sidebar-active-border: rgba(255, 137, 122, 0.2);`
  },
  yesil: {
    name: 'Zümrüt Yeşil',
    color: 'bg-emerald-600',
    light: `--primary-100: #a5d6a7;\n--primary-200: #81c784;\n--primary-300: #1b5e20;\n--accent-100: #4caf50;\n--accent-200: #2e7d32;\n--text-100: #0b1f0b;\n--text-200: #33691e;\n--bg-100: #f3f9f4;\n--bg-200: #e9f4ea;\n--bg-300: #d6e9d7;\n--sidebar-bg: #0a2111;\n--sidebar-text: #c7ebd1;\n--sidebar-border: #13381e;\n--sidebar-hover-bg: #13381e;\n--sidebar-hover-text: #ffffff;\n--sidebar-active-bg: rgba(129, 201, 149, 0.15);\n--sidebar-active-text: #81c995;\n--sidebar-active-border: rgba(129, 201, 149, 0.25);`,
    dark: `--primary-100: #234729;\n--primary-200: #31663b;\n--primary-300: #e8f5e9;\n--accent-100: #66bb6a;\n--accent-200: #81c995;\n--text-100: #ecf5ee;\n--text-200: #a5cfb0;\n--bg-100: #0e1710;\n--bg-200: #152217;\n--bg-300: #1d2e20;\n--sidebar-bg: #0b130d;\n--sidebar-text: #a2b5a7;\n--sidebar-border: #1e3b24;\n--sidebar-hover-bg: #1e3b24;\n--sidebar-hover-text: #ffffff;\n--sidebar-active-bg: rgba(129, 201, 149, 0.12);\n--sidebar-active-text: #81c995;\n--sidebar-active-border: rgba(129, 201, 149, 0.2);`
  },
  turuncu: {
    name: 'Canlı Turuncu',
    color: 'bg-orange-500',
    light: `--primary-100: #ffcc80;\n--primary-200: #ffb74d;\n--primary-300: #e65100;\n--accent-100: #ff9800;\n--accent-200: #f57c00;\n--text-100: #241205;\n--text-200: #5d4037;\n--bg-100: #fcf7f1;\n--bg-200: #f8efe4;\n--bg-300: #f0e1cd;\n--sidebar-bg: #281404;\n--sidebar-text: #ffe3d1;\n--sidebar-border: #3e1f06;\n--sidebar-hover-bg: #3e1f06;\n--sidebar-hover-text: #ffffff;\n--sidebar-active-bg: rgba(255, 152, 0, 0.15);\n--sidebar-active-text: #ff9800;\n--sidebar-active-border: rgba(255, 152, 0, 0.25);`,
    dark: `--primary-100: #462f1a;\n--primary-200: #6a4422;\n--primary-300: #ffe0b2;\n--accent-100: #f57c00;\n--accent-200: #ff9800;\n--text-100: #f6efe6;\n--text-200: #e0b889;\n--bg-100: #17110a;\n--bg-200: #21180f;\n--bg-300: #2c2014;\n--sidebar-bg: #130d08;\n--sidebar-text: #baa898;\n--sidebar-border: #3d2815;\n--sidebar-hover-bg: #3d2815;\n--sidebar-hover-text: #ffffff;\n--sidebar-active-bg: rgba(255, 152, 0, 0.12);\n--sidebar-active-text: #ff9800;\n--sidebar-active-border: rgba(255, 152, 0, 0.2);`
  },
  mor: {
    name: 'Görkemli Mor',
    color: 'bg-purple-600',
    light: `--primary-100: #ce93d8;\n--primary-200: #ba68c8;\n--primary-300: #4a148c;\n--accent-100: #9c27b0;\n--accent-200: #7b1fa2;\n--text-100: #1f0a2b;\n--text-200: #4a2a75;\n--bg-100: #f8f4fb;\n--bg-200: #f1e9f6;\n--bg-300: #e5d6ee;\n--sidebar-bg: #1f0c2d;\n--sidebar-text: #eed6f7;\n--sidebar-border: #321447;\n--sidebar-hover-bg: #321447;\n--sidebar-hover-text: #ffffff;\n--sidebar-active-bg: rgba(216, 180, 254, 0.15);\n--sidebar-active-text: #d8b4fe;\n--sidebar-active-border: rgba(216, 180, 254, 0.25);`,
    dark: `--primary-100: #3a2352;\n--primary-200: #543277;\n--primary-300: #f3e5f5;\n--accent-100: #ab47bc;\n--accent-200: #d8b4fe;\n--text-100: #f2eaf7;\n--text-200: #cda6dc;\n--bg-100: #120d1a;\n--bg-200: #1b1326;\n--bg-300: #251a33;\n--sidebar-bg: #0f0a16;\n--sidebar-text: #b2a3ba;\n--sidebar-border: #321d47;\n--sidebar-hover-bg: #321d47;\n--sidebar-hover-text: #ffffff;\n--sidebar-active-bg: rgba(216, 180, 254, 0.12);\n--sidebar-active-text: #d8b4fe;\n--sidebar-active-border: rgba(216, 180, 254, 0.2);`
  }
}
