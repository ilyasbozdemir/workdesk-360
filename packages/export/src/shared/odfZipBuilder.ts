import JSZip from "jszip";

export function escapeXml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export interface OdfArchiveFiles {
  mimeType: string;
  contentXml: string;
  stylesXml: string;
  metaXml: string;
}

/**
 * OASIS OpenDocument 1.2/1.3 uyumlu ZIP konteyneri üretir.
 * Standarda göre `mimetype` girdisi sıkıştırılmamış (`STORE`) olarak eklenir.
 */
export async function buildOdfArchive(
  files: OdfArchiveFiles,
): Promise<Uint8Array> {
  const zip = new JSZip();

  zip.file("mimetype", files.mimeType, { compression: "STORE" });
  zip.file("content.xml", files.contentXml, { compression: "DEFLATE" });
  zip.file("styles.xml", files.stylesXml, { compression: "DEFLATE" });
  zip.file("meta.xml", files.metaXml, { compression: "DEFLATE" });

  const manifestXml = `<?xml version="1.0" encoding="UTF-8"?>
<manifest:manifest xmlns:manifest="urn:oasis:names:tc:opendocument:xmlns:manifest:1.0" manifest:version="1.2">
  <manifest:file-entry manifest:full-path="/" manifest:version="1.2" manifest:media-type="${escapeXml(files.mimeType)}"/>
  <manifest:file-entry manifest:full-path="content.xml" manifest:media-type="text/xml"/>
  <manifest:file-entry manifest:full-path="styles.xml" manifest:media-type="text/xml"/>
  <manifest:file-entry manifest:full-path="meta.xml" manifest:media-type="text/xml"/>
</manifest:manifest>`;

  zip.file("META-INF/manifest.xml", manifestXml, { compression: "DEFLATE" });

  return zip.generateAsync({ type: "uint8array" });
}
