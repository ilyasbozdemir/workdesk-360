import { buildOdfArchive, escapeXml } from "../../shared/odfZipBuilder";
import type { OdtDocumentInput, OdtExportOptions } from "./types";

export const ODT_MIME_TYPE = "application/vnd.oasis.opendocument.text";

export class OdtSerializer {
  public async serialize(
    doc: OdtDocumentInput,
    options: OdtExportOptions = {},
  ): Promise<Uint8Array> {
    const bodyParts: string[] = [];

    bodyParts.push(
      `<text:h text:style-name="Title" text:outline-level="1">${escapeXml(doc.title)}</text:h>`,
    );
    if (doc.subtitle?.trim()) {
      bodyParts.push(
        `<text:p text:style-name="Subtitle">${escapeXml(doc.subtitle)}</text:p>`,
      );
    }

    for (const section of doc.sections ?? []) {
      if (section.heading?.trim()) {
        bodyParts.push(
          `<text:h text:style-name="Heading_20_1" text:outline-level="2">${escapeXml(section.heading)}</text:h>`,
        );
      }

      for (const p of section.paragraphs ?? []) {
        bodyParts.push(
          `<text:p text:style-name="Standard">${escapeXml(p)}</text:p>`,
        );
      }

      if (section.table && section.table.headers.length > 0) {
        const colCount = section.table.headers.length;
        const tableLines: string[] = [
          `<table:table table:name="Tablo" table:style-name="TableGrid">`,
          `<table:table-column table:number-columns-repeated="${colCount}"/>`,
          `<table:table-header-rows><table:table-row>`,
        ];
        for (const h of section.table.headers) {
          tableLines.push(
            `<table:table-cell table:style-name="TableHeaderCell" office:value-type="string"><text:p text:style-name="TableHeaderText">${escapeXml(h)}</text:p></table:table-cell>`,
          );
        }
        tableLines.push(`</table:table-row></table:table-header-rows>`);

        for (const row of section.table.rows ?? []) {
          tableLines.push(`<table:table-row>`);
          for (let i = 0; i < colCount; i++) {
            const val = row[i] ?? "";
            tableLines.push(
              `<table:table-cell table:style-name="TableBodyCell" office:value-type="string"><text:p text:style-name="Standard">${escapeXml(val)}</text:p></table:table-cell>`,
            );
          }
          tableLines.push(`</table:table-row>`);
        }

        tableLines.push(`</table:table>`);
        bodyParts.push(tableLines.join(""));
      }
    }

    const contentXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-content
  xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"
  xmlns:text="urn:oasis:names:tc:opendocument:xmlns:text:1.0"
  xmlns:table="urn:oasis:names:tc:opendocument:xmlns:table:1.0"
  xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"
  office:version="1.2">
  <office:automatic-styles>
    <style:style style:name="TableGrid" style:family="table">
      <style:table-properties table:align="margins" fo:margin-top="0.2cm" fo:margin-bottom="0.3cm"/>
    </style:style>
    <style:style style:name="TableHeaderCell" style:family="table-cell">
      <style:table-cell-properties fo:background-color="#F1F5F9" fo:padding="0.15cm" fo:border="0.05pt solid #CBD5E1"/>
    </style:style>
    <style:style style:name="TableBodyCell" style:family="table-cell">
      <style:table-cell-properties fo:padding="0.15cm" fo:border="0.05pt solid #CBD5E1"/>
    </style:style>
  </office:automatic-styles>
  <office:body>
    <office:text>
      ${bodyParts.join("\n      ")}
    </office:text>
  </office:body>
</office:document-content>`;

    const stylesXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-styles
  xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:style="urn:oasis:names:tc:opendocument:xmlns:style:1.0"
  xmlns:fo="urn:oasis:names:tc:opendocument:xmlns:xsl-fo-compatible:1.0"
  office:version="1.2">
  <office:styles>
    <style:style style:name="Standard" style:family="paragraph">
      <style:text-properties fo:font-size="11pt" style:font-name="Liberation Sans"/>
    </style:style>
    <style:style style:name="Title" style:family="paragraph" style:parent-style-name="Standard">
      <style:paragraph-properties fo:margin-bottom="0.2cm"/>
      <style:text-properties fo:font-size="16pt" fo:font-weight="bold"/>
    </style:style>
    <style:style style:name="Subtitle" style:family="paragraph" style:parent-style-name="Standard">
      <style:paragraph-properties fo:margin-bottom="0.3cm"/>
      <style:text-properties fo:font-size="11pt" fo:color="#475569"/>
    </style:style>
    <style:style style:name="Heading_20_1" style:family="paragraph" style:parent-style-name="Standard">
      <style:paragraph-properties fo:margin-top="0.3cm" fo:margin-bottom="0.15cm"/>
      <style:text-properties fo:font-size="13pt" fo:font-weight="bold"/>
    </style:style>
    <style:style style:name="TableHeaderText" style:family="paragraph" style:parent-style-name="Standard">
      <style:text-properties fo:font-size="10pt" fo:font-weight="bold"/>
    </style:style>
  </office:styles>
</office:document-styles>`;

    const metaXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-meta
  xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:dc="http://purl.org/dc/elements/1.1/"
  xmlns:meta="urn:oasis:names:tc:opendocument:xmlns:meta:1.0"
  office:version="1.2">
  <office:meta>
    <dc:title>${escapeXml(doc.title)}</dc:title>
    <dc:creator>${escapeXml(doc.author || options.creator || "WorkDesk 360")}</dc:creator>
    <meta:creation-date>${new Date().toISOString()}</meta:creation-date>
  </office:meta>
</office:document-meta>`;

    return buildOdfArchive({
      mimeType: ODT_MIME_TYPE,
      contentXml,
      stylesXml,
      metaXml,
    });
  }
}
