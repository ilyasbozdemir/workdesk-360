import React from "react";
import { renderToString } from "react-dom/server";
import type {
  DocumentDefinition,
  DocumentRenderEngineType,
} from "../types/contracts";
import { projectTemplateData } from "../adapters/documentNormalizer";
import { projectHbsTemplateData } from "../adapters/hbsDataProjector";

export interface DocumentRenderProviderInput {
  canonicalKey: string;
  definition: DocumentDefinition<any>;
  data: Record<string, unknown>;
  headerData?: Record<string, unknown> | null;
  orientation: "portrait" | "landscape";
  personelListesi?: unknown[];
  firmaListesi?: unknown[];
  birimListesi?: unknown[];
  firstPageLimit?: number;
  skipProjection?: boolean;
}

export interface DocumentProjectionSummary {
  engine: DocumentRenderEngineType;
  projectedData: Record<string, unknown>;
  presentFields?: string[];
  missingRequired?: string[];
  missingOptional?: string[];
}

export interface DocumentRenderProviderResult extends DocumentProjectionSummary {
  bodyHtml: string;
}

export interface DocumentRenderProvider {
  readonly engine: DocumentRenderEngineType;
  projectData(input: DocumentRenderProviderInput): DocumentProjectionSummary;
  renderHtml(input: DocumentRenderProviderInput): DocumentRenderProviderResult;
}

function extractHeaderData(
  input: DocumentRenderProviderInput,
): Record<string, unknown> | null {
  if (input.headerData && typeof input.headerData === "object") {
    return input.headerData;
  }
  const nested = input.data?.headerData;
  return nested && typeof nested === "object"
    ? (nested as Record<string, unknown>)
    : null;
}

export const reactRenderProvider: DocumentRenderProvider = {
  engine: "react",
  projectData(input) {
    const rawData =
      input.data && typeof input.data === "object" ? input.data : {};
    const projectedData =
      !input.skipProjection && input.definition.dataMapping
        ? projectTemplateData(rawData, input.definition.dataMapping)
        : rawData;
    return {
      engine: "react",
      projectedData,
    };
  },
  renderHtml(input) {
    const SpecificRenderer = input.definition.renderer;
    if (!SpecificRenderer) {
      throw new Error(
        `React şablonu "${input.canonicalKey}" için renderer bileşeni tanımlanmamış.`,
      );
    }
    const projected = this.projectData(input);
    const bodyHtml = renderToString(
      React.createElement(SpecificRenderer, {
        data: projected.projectedData,
        orientation: input.orientation,
        chrome: "bare",
        scale: 1,
        isEditing: false,
        personelListesi: input.personelListesi ?? [],
        firmaListesi: input.firmaListesi ?? [],
        birimListesi: input.birimListesi ?? [],
        firstPageLimit: input.firstPageLimit,
      }),
    );
    return {
      ...projected,
      bodyHtml,
    };
  },
};

export const hbsRenderProvider: DocumentRenderProvider = {
  engine: "hbs",
  projectData(input) {
    const rawData =
      input.data && typeof input.data === "object" ? input.data : {};
    const fields = input.definition.hbsFields;
    if (!input.skipProjection && fields && fields.length > 0) {
      const result = projectHbsTemplateData({
        data: rawData,
        headerData: extractHeaderData(input),
        fields,
      });
      return {
        engine: "hbs",
        projectedData: result.projectedData,
        presentFields: result.presentFields,
        missingRequired: result.missingRequired,
        missingOptional: result.missingOptional,
      };
    }
    return {
      engine: "hbs",
      projectedData: rawData,
    };
  },
  renderHtml(input) {
    if (!input.definition.hbsRenderer) {
      throw new Error(
        `HBS şablonu "${input.canonicalKey}" için hbsRenderer tanımlanmamış.`,
      );
    }
    const projected = this.projectData(input);
    const bodyHtml = input.definition.hbsRenderer(projected.projectedData);
    return {
      ...projected,
      bodyHtml,
    };
  },
};

export const mustacheRenderProvider: DocumentRenderProvider = {
  engine: "mustache",
  projectData(input) {
    const rawData =
      input.data && typeof input.data === "object" ? input.data : {};
    const fields = input.definition.hbsFields;
    if (!input.skipProjection && fields && fields.length > 0) {
      const result = projectHbsTemplateData({
        data: rawData,
        headerData: extractHeaderData(input),
        fields,
      });
      return {
        engine: "mustache",
        projectedData: result.projectedData,
        presentFields: result.presentFields,
        missingRequired: result.missingRequired,
        missingOptional: result.missingOptional,
      };
    }
    return {
      engine: "mustache",
      projectedData: rawData,
    };
  },
  renderHtml(input) {
    if (!input.definition.mustacheRenderer) {
      throw new Error(
        `Mustache şablonu "${input.canonicalKey}" için mustacheRenderer tanımlanmamış.`,
      );
    }
    const projected = this.projectData(input);
    const bodyHtml = input.definition.mustacheRenderer(projected.projectedData);
    return {
      ...projected,
      bodyHtml,
    };
  },
};

export function createDefaultRenderProviders(): Map<
  DocumentRenderEngineType,
  DocumentRenderProvider
> {
  return new Map<DocumentRenderEngineType, DocumentRenderProvider>([
    ["react", reactRenderProvider],
    ["hbs", hbsRenderProvider],
    ["mustache", mustacheRenderProvider],
  ]);
}
