import { buildOdfArchive, escapeXml } from "../../shared/odfZipBuilder";
import { normalizeOdsSheets } from "./OdsValidator";
import type {
  OdsColumnDef,
  OdsExportInput,
  OdsExportOptions,
} from "./types";

export const ODS_MIME_TYPE = "application/vnd.oasis.opendocument.spreadsheet";

function serializeOdsCell(raw: unknown, col: OdsColumnDef): string {
  if (raw === null || raw === undefined) {
    return `<table:table-cell office:value-type="string"><text:p></text:p></table:table-cell>`;
  }

  if (typeof raw === "number" && Number.isFinite(raw)) {
    return `<table:table-cell office:value-type="float" office:value="${raw}"><text:p>${raw}</text:p></table:table-cell>`;
  }

  if (typeof raw === "boolean") {
    const label = raw ? "Evet" : "Hayır";
    return `<table:table-cell office:value-type="boolean" office:boolean-value="${raw}"><text:p>${label}</text:p></table:table-cell>`;
  }

  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    const iso = raw.toISOString();
    return `<table:table-cell office:value-type="date" office:date-value="${iso}"><text:p>${escapeXml(iso.slice(0, 10))}</text:p></table:table-cell>`;
  }

  if (col.type === "number") {
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && String(raw).trim() !== "") {
      return `<table:table-cell office:value-type="float" office:value="${parsed}"><text:p>${parsed}</text:p></table:table-cell>`;
    }
  }

  return `<table:table-cell office:value-type="string"><text:p>${escapeXml(raw)}</text:p></table:table-cell>`;
}

export class OdsSerializer {
  public async serialize(
    input: OdsExportInput,
    options: OdsExportOptions = {},
  ): Promise<Uint8Array> {
    const sheets = normalizeOdsSheets(input);
    const title =
      ("title" in input && input.title) || sheets[0]?.name || "Tablo";

    const tableBlocks: string[] = [];

    for (const sheet of sheets) {
      const activeCols = sheet.columns.filter((c) => c.include !== false);
      const rowsXml: string[] = [];

      rowsXml.push(`<table:table-row>`);
      for (const col of activeCols) {
        rowsXml.push(
          `<table:table-cell table:style-name="HeaderCell" office:value-type="string"><text:p>${escapeXml(col.header)}</text:p></table:table-cell>`,
        );
      }
      rowsXml.push(`</table:table-row>`);

      for (const row of sheet.rows ?? []) {
        rowsXml.push(`<table:table-row>`);
        for (const col of activeCols) {
          rowsXml.push(serializeOdsCell(row[col.key], col));
        }
        rowsXml.push(`</table:table-row>`);
      }

      tableBlocks.push(
        `<table:table table:name="${escapeXml(sheet.name)}">
          <table:table-column table:number-columns-repeated="${activeCols.length}"/>
          ${rowsXml.join("\n          ")}
        </table:table>`,
      );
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
    <style:style style:name="HeaderCell" style:family="table-cell">
      <style:table-cell-properties fo:background-color="#E2E8F0"/>
      <style:text-properties fo:font-weight="bold"/>
    </style:style>
  </office:automatic-styles>
  <office:body>
    <office:spreadsheet>
      ${tableBlocks.join("\n      ")}
    </office:spreadsheet>
  </office:body>
</office:document-content>`;

    const stylesXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-styles
  xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  office:version="1.2">
  <office:styles/>
</office:document-styles>`;

    const metaXml = `<?xml version="1.0" encoding="UTF-8"?>
<office:document-meta
  xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0"
  xmlns:dc="http://purl.org/dc/elements/1.1/"
  xmlns:meta="urn:oasis:names:tc:opendocument:xmlns:meta:1.0"
  office:version="1.2">
  <office:meta>
    <dc:title>${escapeXml(title)}</dc:title>
    <dc:creator>${escapeXml(options.creator || "WorkDesk 360")}</dc:creator>
    <meta:creation-date>${new Date().toISOString()}</meta:creation-date>
  </office:meta>
</office:document-meta>`;

    return buildOdfArchive({
      mimeType: ODS_MIME_TYPE,
      contentXml,
      stylesXml,
      metaXml,
    });
  }
}
