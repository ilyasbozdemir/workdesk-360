import { dataMapping } from "./data.mapping";
import { dagitimCizelgesiRoute } from "./route.definition";

export const definition = {
  id: "dagitim-cizelgesi",
  version: 1,
  dataMapping,
  mapping: dataMapping,
  routeDefinition: dagitimCizelgesiRoute,
};
