import React from 'react'
import { Calculator } from 'lucide-react'
import { TeminDosyasi } from '../../../../dosyalar.hooks'

export interface YaklasikMaliyetCardProps {
  formData: Partial<TeminDosyasi>
  defaultEsas: string
  onUpdate: (patch: Partial<TeminDosyasi>) => void
}

export const YaklasikMaliyetCard: React.FC<YaklasikMaliyetCardProps> = ({
  formData,
  defaultEsas,
  onUpdate
}) => {
  const hesaplamaModu = formData.yaklasik_maliyet_hesaplamasi || 'burada'

  return (
    <div className="col-span-full space-y-3 p-4 rounded-2xl bg-indigo-50/40 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40">
      <div className="flex items-center gap-2 pb-1.5 border-b border-indigo-100/80 dark:border-indigo-900/40">
        <Calculator size={16} className="text-indigo-600 dark:text-indigo-400" />
        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
          Yaklaşık Maliyet ve Hesaplama Esasları
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-455 mb-1.5">
            Yaklaşık Maliyet Hesabı
          </label>
          <select
            value={hesaplamaModu}
            onChange={(e) =>
              onUpdate({
                yaklasik_maliyet_hesaplamasi: e.target.value,
                yaklasik_maliyet: e.target.value !== 'onceden' ? 0 : formData.yaklasik_maliyet
              })
            }
            className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-200 font-semibold"
          >
            <option value="burada">Burada Hesaplanacak (Teklifler ile)</option>
            <option value="onceden">Önceden Hesaplandı (Tutar Girilecek)</option>
            <option value="hesaplanmayacak">Hesaplanmayacak</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-455 mb-1.5">
            Yaklaşık Maliyet KDV Durumu
          </label>
          <select
            value={formData.yaklasik_maliyet_kdv_dahil_mi ?? 0}
            onChange={(e) =>
              onUpdate({ yaklasik_maliyet_kdv_dahil_mi: parseInt(e.target.value, 10) })
            }
            className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-200 font-semibold"
          >
            <option value={0}>KDV Hariç</option>
            <option value={1}>KDV Dahil</option>
          </select>
          <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1 leading-tight">
            Kalem bazlı KDV oranları (%1, %10, %20 vb.) İhtiyaç Listesinde satır satır
            belirlenir.
          </p>
        </div>

        {hesaplamaModu === 'onceden' && (
          <div className="animate-in fade-in duration-200">
            <label className="block text-xs font-bold text-slate-650 dark:text-slate-400 mb-1.5">
              Hesaplanan Yaklaşık Maliyet Tutar *
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              required
              value={formData.yaklasik_maliyet || ''}
              onChange={(e) => onUpdate({ yaklasik_maliyet: parseFloat(e.target.value) || 0 })}
              placeholder="0.00"
              className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-200 font-bold"
            />
          </div>
        )}

        {hesaplamaModu === 'burada' && (
          <div className="animate-in fade-in duration-200">
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-455 mb-1.5">
              Hesaplama Yöntemi / Dayanağı
            </label>
            <select
              title="Hesaplama Yöntemi / Dayanağı"
              value={formData.komisyon_takdiri || 'Sadece araştırma fiyatları dikkate alınacak'}
              onChange={(e) => onUpdate({ komisyon_takdiri: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-200"
            >
              <option value="Sadece araştırma fiyatları dikkate alınacak">
                Sadece araştırma fiyatları dikkate alınacak
              </option>
              <option value="Komisyon takdiri kullanılacak">Komisyon takdiri kullanılacak</option>
              <option value="Son alım fiyatlarını da kullan">
                Son alım fiyatlarını da kullan
              </option>
            </select>
          </div>
        )}

        {hesaplamaModu !== 'hesaplanmayacak' && (
          <div className="animate-in fade-in duration-200">
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-455 mb-1.5">
              Hesaplama Esası
            </label>
            <select
              title="Hesaplama Esası"
              value={formData.hesaplama_esasi || defaultEsas}
              onChange={(e) => onUpdate({ hesaplama_esasi: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-955 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500 text-slate-800 dark:text-slate-200 font-semibold"
            >
              <option value="En Düşük fiyat esasına göre">En Düşük fiyat esasına göre</option>
              <option value="Ortalama fiyat esasına göre">Ortalama fiyat esasına göre</option>
            </select>
          </div>
        )}
      </div>
    </div>
  )
}
