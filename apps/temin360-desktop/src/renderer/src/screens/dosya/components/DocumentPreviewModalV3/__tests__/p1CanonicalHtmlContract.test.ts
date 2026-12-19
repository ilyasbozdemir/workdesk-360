import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { registerTeminTemplates } from "@temin360/document-templates";
import {
  compileDocumentHtml,
  compileDocumentHtmlViaEngine,
} from "../hooks/helpers/previewExportUtils";

const TEMPLATE_KEY = "piyasa_fiyat_arastirma_tutanagi";

describe("C — Kanonik HTML derleme, A4/CDN sözleşmesi ve fallback sınırı", () => {
  beforeAll(() => {
    registerTeminTemplates();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete (globalThis as any).window?.electron;
  });

  const baseParams = () => ({
    activeTemplateConf: {
      id: "piyasa-fiyat-arastirma-tutanagi",
      name: "Piyasa Fiyat Araştırması Tutanağı",
    },
    formData: {
      konu: "Masaüstü Bilgisayar Alımı",
      kurumAdi: "Test Belediyesi",
      harcamaBirimi: "Fen İşleri Müdürlüğü",
      tarih: "17.12.2026",
      harcamaYetkilisiAdi: "Baskan Adı Soyadı",
      harcamaYetkilisiUnvan: "Fen İşleri Müdürü",
    },
    personelListesi: [],
    firmaListesi: [],
    localShowLogoLeft: false,
    localShowLogoRight: false,
    logoLeft: null,
    logoRight: null,
    institutionLogo: null,
    orientation: "portrait" as const,
  });

  it("compileDocumentHtmlViaEngine Main çıktısını kanonik IPC kanalıyla ve projekte veriyle ister", async () => {
    const invoke = vi.fn().mockResolvedValue({
      success: true,
      data: { html: "<!DOCTYPE html><html><body>KANONİK_HTML</body></html>" },
    });
    (globalThis as any).window = {
      electron: { ipcRenderer: { invoke } },
    };

    const result = await compileDocumentHtmlViaEngine({
      ...baseParams(),
      orientation: "landscape",
    });

    expect(result).toEqual({
      templateKey: TEMPLATE_KEY,
      html: "<!DOCTYPE html><html><body>KANONİK_HTML</body></html>",
    });
    expect(invoke).toHaveBeenCalledTimes(1);
    const [channel, payload] = invoke.mock.calls[0];
    expect(channel).toBe("procurement:documents:compile-html");
    expect(payload).toEqual(
      expect.objectContaining({
        templateId: TEMPLATE_KEY,
        orientation: "landscape",
        skipProjection: true,
        personelListesi: [],
        firmaListesi: [],
        data: expect.objectContaining({
          harcamaYetkilisiAdi: "Baskan Adı Soyadı",
          harcamaYetkilisiUnvan: "Fen İşleri Müdürü",
          tarih: "17.12.2026",
          kurumAdi: "Test Belediyesi",
          orientation: "landscape",
        }),
      }),
    );
    // Veri projekte edilmiş olmalı: ham formData aynen gönderilmemeli (çift projeksiyon yok)
    expect(payload.data).not.toBe(baseParams().formData);
    expect(payload.data).not.toHaveProperty("konu");
  });

  it("compileDocumentHtmlViaEngine Main hatası döndürdüğünde aktif hatayı fırlatır (sessiz boş HTML yok)", async () => {
    const invoke = vi.fn().mockResolvedValue({
      success: false,
      error: { message: "Main derleme hatası" },
    });
    (globalThis as any).window = {
      electron: { ipcRenderer: { invoke } },
    };

    await expect(compileDocumentHtmlViaEngine(baseParams())).rejects.toThrow(
      "Main derleme hatası",
    );
  });

  it("lokal compileDocumentHtml (fallback) A4 ölçüsünü, yönlendirmeyi ve CDN-siz kabuğu üretir", () => {
    const html = compileDocumentHtml({
      ...baseParams(),
      orientation: "landscape",
    });

    expect(html).toContain("size: 297mm 210mm;");
    expect(html).toContain("margin: 0;");
    expect(html).toContain("a4-document-root landscape");
    expect(html).not.toMatch(/<script\b/i);
    expect(html).not.toMatch(/https?:\/\//i);
    expect(html).not.toMatch(/cdn/i);
  });

  it("lokal compileDocumentHtml portrait yönünde 210mm x 297mm ve portrait kök sınıfı üretir", () => {
    const html = compileDocumentHtml({
      ...baseParams(),
      orientation: "portrait",
    });

    expect(html).toContain("size: 210mm 297mm;");
    expect(html).toContain("a4-document-root portrait");
  });
});
