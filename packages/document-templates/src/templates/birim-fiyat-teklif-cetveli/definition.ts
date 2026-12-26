import { dataMapping } from "./data.mapping";
import { birimFiyatCetveliRoute } from "./route.definition";

export const definition = {
  id: "birim-fiyat-teklif-cetveli",
  version: 1,
  dataMapping,
  mapping: dataMapping,
  routeDefinition: birimFiyatCetveliRoute,
};
