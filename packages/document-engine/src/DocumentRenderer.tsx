import React from "react";
import { InvalidTemplateKeyError, TemplateRegistry } from "./TemplateRegistry";
import { DocumentRendererComponentProps } from "./types/contracts";
import { projectTemplateData } from "./adapters/documentNormalizer";
import { projectHbsTemplateData } from "./adapters/hbsDataProjector";

export interface DocumentRendererProps<K extends string = string>
  extends DocumentRendererComponentProps {
  templateKey: K;
  registry?: TemplateRegistry;
}

/**
 * Belge Çizim Yönlendiricisi (DocumentRenderer)
 * - Verilen templateKey üzerinden TemplateRegistry'deki ilgili belge tanımını bulur.
 * - engine === 'hbs' ise Handlebars çıktısını izole iframe ile çizer;
 *   aksi halde ilgili React şablon bileşenini çalıştırır.
 */
export function DocumentRenderer(
  props: DocumentRendererProps,
): React.JSX.Element {
  const { templateKey, registry = TemplateRegistry.default } = props;

  if (!registry.has(templateKey)) {
    throw new InvalidTemplateKeyError(templateKey);
  }

  const definition = registry.get(templateKey);

  if (definition.engine === "hbs") {
    if (!definition.hbsRenderer) {
      throw new Error(
        `HBS şablonu "${templateKey}" için hbsRenderer tanımlanmamış.`,
      );
    }
    const rawData =
      props.data && typeof props.data === "object"
        ? (props.data as Record<string, unknown>)
        : {};
    const projectedForHbs =
      definition.hbsFields && definition.hbsFields.length > 0
        ? projectHbsTemplateData({
            data: rawData,
            headerData:
              rawData.headerData && typeof rawData.headerData === "object"
                ? (rawData.headerData as Record<string, unknown>)
                : null,
            fields: definition.hbsFields,
          }).projectedData
        : rawData;
    const html = definition.hbsRenderer(projectedForHbs);

    return React.createElement("iframe", {
      title: definition.title || templateKey,
      srcDoc: html,
      sandbox: "allow-same-origin",
      className: props.className,
      style: {
        width: "100%",
        minHeight: "297mm",
        border: 0,
        backgroundColor: "#ffffff",
        transform:
          props.scale && props.scale !== 1
            ? `scale(${props.scale})`
            : undefined,
        transformOrigin: "top center",
        ...props.style,
      },
    });
  }

  const SpecificRenderer = definition.renderer;
  if (!SpecificRenderer) {
    throw new Error(
      `React şablonu "${templateKey}" için renderer bileşeni tanımlanmamış.`,
    );
  }
  const projectedData =
    definition.dataMapping && props.data && typeof props.data === "object"
      ? projectTemplateData(
          props.data as Record<string, unknown>,
          definition.dataMapping,
        )
      : props.data;

  return React.createElement(SpecificRenderer, {
    data: projectedData as any,
    orientation: props.orientation,
    chrome: props.chrome,
    scale: props.scale,
    isEditing: props.isEditing,
    onFieldChange: props.onFieldChange,
    personelListesi: props.personelListesi,
    firmaListesi: props.firmaListesi,
    birimListesi: props.birimListesi,
    firstPageLimit: props.firstPageLimit,
    className: props.className,
    style: props.style,
    containerRef: props.containerRef,
  });
}
