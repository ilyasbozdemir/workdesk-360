import { dataMapping } from './data.mapping';
import { arastirmaMektubuRoute } from './route.definition';

export const definition = {
  id: 'arastirma-mektubu',
  version: 1,
  dataMapping,
  mapping: dataMapping,
  routeDefinition: arastirmaMektubuRoute,
};
