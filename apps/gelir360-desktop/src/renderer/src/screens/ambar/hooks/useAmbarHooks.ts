import { useAmbarCrud } from './useAmbarCrud'
import { useAmbarStok } from './useAmbarStok'
import { useAmbarTif } from './useAmbarTif'

export function useAmbarHooks(selectedAmbarId?: number, selectedDosyaId?: number) {
  const crud = useAmbarCrud()
  const stok = useAmbarStok(selectedAmbarId)
  const tif = useAmbarTif(selectedDosyaId)

  return {
    ...crud,
    ...stok,
    ...tif
  }
}
