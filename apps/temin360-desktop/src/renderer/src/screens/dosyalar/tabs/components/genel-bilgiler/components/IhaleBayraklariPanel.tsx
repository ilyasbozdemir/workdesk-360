import React from 'react'
import { TeminDosyasi } from '../../../../dosyalar.hooks'

export interface IhaleBayraklariPanelProps {
  formData: Partial<TeminDosyasi>
  onUpdate: (patch: Partial<TeminDosyasi>) => void
}

interface FlagCheckboxItem {
  id: string
  field: keyof TeminDosyasi
  label: string
  onlyForHizmet?: boolean
}

const FLAG_ITEMS: FlagCheckboxItem[] = [
  { id: 'alt_yuklenici', field: 'alt_yuklenici_olacak_mi', label: 'Alt Yüklenici Olabilir' },
  { id: 'kismi_teklif', field: 'kismi_teklif_verilecek_mi', label: 'Kısmi Teklife Açık' },
  { id: 'avans', field: 'avans_verilecek_mi', label: 'Avans Ödemesi Var' },
  { id: 'tibbi_cihaz', field: 'tibbi_cihaz_alimi_mi', label: 'Tıbbi Cihaz Alımı' },
  {
    id: 'yillara_yaygin',
    field: 'yillara_yaygin',
    label: 'Yıllara Yaygın Hizmet Alımı',
    onlyForHizmet: true
  },
  {
    id: 'sozlesme_yapilacak_mi',
    field: 'sozlesme_yapilacak_mi',
    label: 'Sözleşme Yapılacak mı?',
    onlyForHizmet: true
  }
]

export const IhaleBayraklariPanel: React.FC<IhaleBayraklariPanelProps> = ({
  formData,
  onUpdate
}) => {
  const visibleFlags = FLAG_ITEMS.filter(
    (item) => !item.onlyForHizmet || formData.tur === 'hizmet'
  )

  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-5 rounded-2xl bg-slate-55 dark:bg-slate-950/20 border border-slate-200 dark:border-slate-800/80">
      {visibleFlags.map((item) => (
        <div key={item.id} className="flex items-center gap-2">
          <input
            type="checkbox"
            id={item.id}
            checked={formData[item.field] === 1}
            onChange={(e) => onUpdate({ [item.field]: e.target.checked ? 1 : 0 })}
            className="w-4 h-4 text-blue-600 border-slate-350 dark:border-slate-800 rounded focus:ring-blue-500"
          />
          <label
            htmlFor={item.id}
            className="text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer"
          >
            {item.label}
          </label>
        </div>
      ))}
    </div>
  )
}
