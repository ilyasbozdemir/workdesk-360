/**
 * Belge sayfa formatı — TEK KAYNAK.
 *
 * A4 fiziksel ölçüleri, yönlendirme (portrait/landscape) ve dışa aktarılan belge
 * HTML kabuğu (preview, print ve PDF) buradan üretilir. Böylece:
 * - Preview (React `DocumentRenderer`) ile PDF/Print HTML'i aynı `@page` kuralını kullanır,
 * - A4 boyutu/marjı tek yerde tanımlıdır (kopya `@page` kuralları oluşmaz),
 * - portrait/landscape her iki yolda da aynı şekilde uygulanır.
 */

export type DocumentOrientation = "portrait" | "landscape";

/** A4 kısa kenar (mm) */
export const A4_WIDTH_MM = 210;
/** A4 uzun kenar (mm) */
export const A4_HEIGHT_MM = 297;

/**
 * `@page { size: ... }` için CSS değeri.
 * CSS `size` sözdiziminde ilk değer genişlik, ikincisi yüksekliktir.
 */
export function getPageSizeCss(orientation: DocumentOrientation = "portrait"): string {
  return orientation === "landscape"
    ? `${A4_HEIGHT_MM}mm ${A4_WIDTH_MM}mm`
    : `${A4_WIDTH_MM}mm ${A4_HEIGHT_MM}mm`;
}

/**
 * Sayfa kenar boşluğu. Şablonlar kendi iç `padding`'lerini kullandığı için
 * `@page` marjı 0'dır; böylece PDF'te çift marj oluşmaz.
 */
export const DOCUMENT_PAGE_MARGIN = "0";

/**
 * Dışa aktarılan (print/PDF) belge HTML'i için ortak kabuk.
 * Preview ve PDF aynı HTML'i kullandığından stil parity'si korunur.
 *
 * Not: Harici CDN/script YOKTUR — internetsiz PDF üretimi desteklenir.
 */
export function buildDocumentHtmlShell(params: {
  title: string;
  orientation?: DocumentOrientation;
  bodyHtml: string;
  rootClassName?: string;
  /** false ise gövde ek bir sarmalayıcı <div> olmadan yerleştirilir. */
  wrapBody?: boolean;
}): string {
  const { title, orientation = "portrait", bodyHtml, rootClassName, wrapBody = true } = params;
  const pageSize = getPageSizeCss(orientation);
  const rootClass = rootClassName
    ? ` class="${rootClassName}"`
    : ` class="a4-document-root ${orientation}"`;
  const bodyContent = wrapBody
    ? `<div${rootClass} data-document-root="true">
    ${bodyHtml}
  </div>`
    : bodyHtml;

  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
  <style>
    @page {
      size: ${pageSize};
      margin: ${DOCUMENT_PAGE_MARGIN};
    }
    *, *::before, *::after {
      box-sizing: border-box;
    }
    body {
      margin: 0;
      padding: 0;
      background-color: #ffffff;
      color: #000000;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
      font-family: Arial, sans-serif;
    }
  </style>
</head>
<body>
  ${bodyContent}
</body>
</html>`;
}
