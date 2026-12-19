import { dataMapping } from './data.mapping';
import { birimFiyatTeklifCetveliRoute } from './route.definition';

export const definition = {
  id: 'birim-fiyat-teklif-mektubu',
  version: 1,
  dataMapping,
  mapping: dataMapping,
  routeDefinition: birimFiyatTeklifCetveliRoute,
};
