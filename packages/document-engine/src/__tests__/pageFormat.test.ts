import { describe, expect, it } from 'vitest';
import {
  A4_HEIGHT_MM,
  A4_WIDTH_MM,
  buildDocumentHtmlShell,
  getPageSizeCss,
} from '../index';

describe('A4 / Print-PDF HTML kabuğu tek kaynak sözleşmesi', () => {
  it('portrait ve landscape için @page size tek kaynaktan üretilir', () => {
    expect(getPageSizeCss('portrait')).toBe(`${A4_WIDTH_MM}mm ${A4_HEIGHT_MM}mm`);
    expect(getPageSizeCss('landscape')).toBe(`${A4_HEIGHT_MM}mm ${A4_WIDTH_MM}mm`);
    expect(getPageSizeCss()).toBe(`${A4_WIDTH_MM}mm ${A4_HEIGHT_MM}mm`);
  });

  it('buildDocumentHtmlShell portrait kabukta A4 ölçüsü, sıfır marj ve doğru kök sınıfını üretir', () => {
    const html = buildDocumentHtmlShell({
      title: 'Test Belgesi',
      orientation: 'portrait',
      bodyHtml: '<p>Gövde</p>',
    });

    expect(html).toContain('size: 210mm 297mm;');
    expect(html).toContain('margin: 0;');
    expect(html).toContain('class="a4-document-root portrait"');
    expect(html).toContain('<div class="a4-document-root portrait" data-document-root="true">');
    expect(html).toContain('<p>Gövde</p>');
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
  });

  it('buildDocumentHtmlShell landscape kabukta sayfa ölçüsünü/yönünü çevirir', () => {
    const html = buildDocumentHtmlShell({
      title: 'Yatay Cetvel',
      orientation: 'landscape',
      bodyHtml: '<table></table>',
      rootClassName: 'custom-root landscape',
    });

    expect(html).toContain('size: 297mm 210mm;');
    expect(html).toContain('class="custom-root landscape"');
    expect(html).not.toContain('a4-document-root');
  });

  it('harici CDN / script / stylesheet referansı içermez (çevrimdışı PDF güvenliği)', () => {
    const html = buildDocumentHtmlShell({
      title: 'Güvenli Kabuk',
      orientation: 'portrait',
      bodyHtml: '<div>içerik</div>',
    });

    expect(html).not.toMatch(/<script\b/i);
    expect(html).not.toMatch(/<link\b/i);
    expect(html).not.toMatch(/https?:\/\//i);
    expect(html).not.toMatch(/cdn/i);
    expect(html).not.toMatch(/@import/i);
  });

  it('wrapBody false gövdeyi ek sarmalayıcı olmadan yerleştirir', () => {
    const html = buildDocumentHtmlShell({
      title: 'Ham',
      orientation: 'portrait',
      bodyHtml: '<section id="only">Tek</section>',
      wrapBody: false,
    });

    expect(html).toContain('<section id="only">Tek</section>');
    expect(html).not.toContain('data-document-root="true"');
  });
});
