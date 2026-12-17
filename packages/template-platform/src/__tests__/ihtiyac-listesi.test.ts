import assert from "node:assert/strict";
import test from "node:test";
import {
  BuiltInTemplateCatalog,
  InMemoryTemplateStorage,
  TemplatePlatformRenderer,
  loadIhtiyacListesiPackage,
  renderIhtiyacListesiHbs,
  validateIhtiyacListesiData,
} from "../index.js";

test("ihtiyac-listesi paketi manifest, açıklama ve varyant bilgilerini taşır", () => {
  const pkg = loadIhtiyacListesiPackage();
  assert.equal(pkg.manifest.id, "ihtiyac-listesi");
  assert.equal(pkg.manifest.status, "published");
  assert.ok(pkg.manifest.description && pkg.manifest.description.includes("4734"));
  assert.ok(pkg.manifest.fields && pkg.manifest.fields.length >= 10);
  assert.ok(pkg.manifest.variants?.mal);
  assert.ok(pkg.manifest.variants?.hizmet);
  assert.ok(pkg.manifest.variants?.danismanlik);
  assert.ok(pkg.manifest.variants?.yapim);
});

test("mal ve yapım alım türleri için doğru tablo başlıkları ve satırları ile HTML üretir", () => {
  const malHtml = renderIhtiyacListesiHbs({
    alimTuru: "mal",
    antetSatirlari: ["T.C.", "ANKARA VALİLİĞİ", "Bilgi İşlem Şube Müdürlüğü"],
    evrakSayisi: "10234521-934.01-0001",
    tarih: "2026-12-17",
    sunulacakMakamAdi: "HARCAMA YETKİLİLİĞİNE",
    ihtiyacYeri: "Merkez Bina",
    hazirlayanPersonelAdi: "Ahmet Yılmaz",
    hazirlayanPersonelUnvan: "Şef",
    onaylayanPersonelAdi: "Mehmet Demir",
    onaylayanPersonelUnvan: "Şube Müdürü",
    kurumIci: true,
    kurumAdres: "Gizli Adres",
    ihtiyacKalemleri: [
      {
        siraNo: 1,
        tasinirKodu: "150.01.01",
        malzemeAdi: "A4 Fotokopi Kağıdı",
        ozelligi: "80 gr 1. hamur",
        birimi: "Paket",
        kdvOrani: 20,
        miktar: 50,
      },
    ],
  });

  assert.ok(malHtml.includes("Taşınır Kodu"));
  assert.ok(malHtml.includes("Malzeme Adı"));
  assert.ok(malHtml.includes("A4 Fotokopi Kağıdı"));
  assert.ok(malHtml.includes("17.12.2026"));
  assert.ok(malHtml.includes("OLUR"));
  // kurumIci: true olduğunda alt iletişim bilgisi basılmamalı
  assert.ok(!malHtml.includes("Gizli Adres"));

  const yapimHtml = renderIhtiyacListesiHbs({
    alimTuru: "yapim",
    sunulacakMakamAdi: "HARCAMA YETKİLİLİĞİNE",
    ihtiyacYeri: "Ek Hizmet Binası",
    kurumIci: false,
    kurumAdres: "Ulus / Ankara",
    ihtiyacKalemleri: [
      {
        pozNo: "15.120.1001",
        imalatAdi: "İç Cephe Boyası",
        teknikTarifi: "2 kat su bazlı plastik boya",
        olcuBirimi: "m2",
        kdvOrani: 20,
        miktar: 120,
      },
    ],
  });

  assert.ok(yapimHtml.includes("Poz No / İş Kalemi No"));
  assert.ok(yapimHtml.includes("15.120.1001"));
  assert.ok(yapimHtml.includes("İç Cephe Boyası"));
  assert.ok(yapimHtml.includes("Ulus / Ankara"));
});

test("BuiltInTemplateCatalog ve TemplatePlatformRenderer üzerinden indir-kur-render akışı çalışır", async () => {
  const catalog = new BuiltInTemplateCatalog();
  const list = await catalog.listAvailable({ query: "ihtiyac" });
  assert.ok(list.some((item) => item.id === "ihtiyac-listesi"));

  const downloaded = await catalog.download("ihtiyac-listesi");
  assert.ok(downloaded);

  const renderer = new TemplatePlatformRenderer();
  const html = renderer.render(
    downloaded.source,
    {
      alimTuru: "hizmet",
      ihtiyacYeri: "Destek Hizmetleri",
      ihtiyacKalemleri: [
        { hizmetKodu: "HZM-01", hizmetAdi: "Bakım Onarım", birimi: "Ay", kdvOrani: 20, miktar: 3 },
      ],
    },
    { templateId: "ihtiyac-listesi" },
  );

  assert.ok(html.includes("Hizmet Kodu"));
  assert.ok(html.includes("Bakım Onarım"));

  const validation = validateIhtiyacListesiData({ ihtiyacKalemleri: [] });
  assert.equal(validation.valid, true);
  assert.ok(validation.warnings.length > 0);
});

test("InMemoryTemplateStorage yayınlanmış sürümü korur ve sürüm geçişine izin verir", async () => {
  const storage = new InMemoryTemplateStorage<{ source: string }>();
  const pkg = loadIhtiyacListesiPackage();

  await storage.saveDraft(pkg.manifest, { source: pkg.source });
  await storage.publish("ihtiyac-listesi", 1, "v1 yayınlandı");

  await assert.rejects(
    () => storage.saveDraft(pkg.manifest, { source: "bozuk" }),
    /Yayınlanmış şablon sürümü/,
  );

  const draftV2 = await storage.createDraftFromVersion(
    "ihtiyac-listesi",
    1,
    2,
    "v2 yeni tablo stili",
  );
  assert.equal(draftV2.metadata.version, 2);
  assert.equal(draftV2.metadata.status, "draft");

  await storage.publish("ihtiyac-listesi", 2);
  assert.equal((await storage.getActiveVersion("ihtiyac-listesi"))?.metadata.version, 2);

  await storage.activateVersion("ihtiyac-listesi", 1);
  assert.equal((await storage.getActiveVersion("ihtiyac-listesi"))?.metadata.version, 1);
});

test("ihtiyac-oluru şablonu layout blok helper ile tam HTML gövdesini render eder", async () => {
  const catalog = new BuiltInTemplateCatalog();
  const pkg = await catalog.download("ihtiyac-oluru");
  assert.ok(pkg);

  const renderer = new TemplatePlatformRenderer();
  const html = renderer.render(pkg.source, {
    institution: { name: "Örnek Kurum", unit: "Destek Hizmetleri" },
    document: { number: "2026/01", date: "2026-12-17" },
    procurementMeta: {
      fileNumber: "2026/DT-1",
      budgetYear: "2026",
      procurementMethod: "22/d",
      creator: "Ali Kaya",
    },
    justificationText: "Birim fotokopi kağıdı ihtiyacı.",
    items: [{ name: "A4 Kağıt", quantity: 10, unit: "Paket" }],
    harcamaYetkilisi: { name: "Veli Demir", title: "Müdür" },
  });

  assert.ok(html.includes("<title>İhtiyaç ve Harcama Onay Belgesi</title>"));
  assert.ok(html.includes("Birim fotokopi kağıdı ihtiyacı."));
  assert.ok(html.includes("A4 Kağıt"));
  assert.ok(html.includes("Veli Demir"));
});
