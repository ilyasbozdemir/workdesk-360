import { dataMapping } from './data.mapping';
import { fiyatArastirmaMektubuRoute } from './route.definition';

export const definition = {
  id: 'fiyat-arastirma-mektubu',
  version: 1,
  dataMapping,
  mapping: dataMapping,
  routeDefinition: fiyatArastirmaMektubuRoute,
};
