import assert from "node:assert/strict";
import test from "node:test";
import {
  BuiltInTemplateCatalog,
  InMemoryTemplateStorage,
  TemplatePlatformRenderer,
  loadIhtiyacListesiPackage,
  normalizeSablonVeri,
  renderIhtiyacListesiHbs,
  renderIhtiyacListesiSablon,
  renderIhtiyacListesiSablonDocument,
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

test("parçalı hbs şablonları kilitli veri alanlarıyla render edilir", () => {
  const veri = {
    kurum: "Örnek Belediye Başkanlığı",
    birim: "Bilgi İşlem Müdürlüğü",
    sayi: "2026/125",
    tarih: "19.12.2026",
    konu: "Bilgisayar alımı",
    kalemler: [
      {
        ad: "Masaüstü Bilgisayar",
        ozellik: "Intel Core i7, 16 GB RAM",
        birim: "Adet",
        miktar: "5",
      },
    ],
    firma: { ad: "XYZ Teknoloji Ltd. Şti.", adres: "Ulus / Ankara" },
    komisyon: [
      { gorev: "Başkan", ad: "Ahmet Yılmaz", unvan: "Bilgi İşlem Şefi" },
    ],
  };

  const fiyatHtml = renderIhtiyacListesiSablon(
    "fiyat-mektup",
    veri,
    "Fiyat Araştırma Mektubu",
  );
  assert.ok(fiyatHtml.includes('data-alan="kurum"'));
  assert.ok(fiyatHtml.includes("Örnek Belediye Başkanlığı"));
  assert.ok(fiyatHtml.includes('data-alan="firma_ad"'));
  assert.ok(fiyatHtml.includes("XYZ Teknoloji Ltd. Şti."));
  assert.ok(fiyatHtml.includes('data-alan="kgorev0"'));
  assert.ok(fiyatHtml.includes("Ahmet Yılmaz"));
  assert.ok(fiyatHtml.includes('data-alan="ad0"'));
  assert.ok(fiyatHtml.includes("Masaüstü Bilgisayar"));
  assert.ok(fiyatHtml.includes("Toplam"));

  const mektupHtml = renderIhtiyacListesiSablon("mektup", veri);
  assert.ok(mektupHtml.includes("İhtiyaç Listesi"));
  assert.ok(mektupHtml.includes("Hazırlayan"));
  assert.ok(mektupHtml.includes('data-alan="sayi"'));

  const cetvelHtml = renderIhtiyacListesiSablon(
    "cetvel",
    veri,
    "Birim Fiyat Teklif Cetveli",
  );
  assert.ok(cetvelHtml.includes("Birim Fiyat Teklif Cetveli"));
  assert.ok(cetvelHtml.includes("XYZ Teknoloji Ltd. Şti."));

  const onayHtml = renderIhtiyacListesiSablon("onay", veri, "Onay Belgesi");
  assert.ok(onayHtml.includes("OLUR"));
  assert.ok(onayHtml.includes('data-alan="onay_tarih"'));
  assert.ok(onayHtml.includes('data-alan="kad0"'));
});

test("legacy ihtiyaç listesi verisi parçalı hbs şablonlarına dönüştürülür", () => {
  const legacyVeri = {
    kurumAdi: "Örnek Belediye Başkanlığı",
    birimAdi: "Bilgi İşlem Müdürlüğü",
    dosyaNo: "2026/125",
    belgeTarihi: "2026-12-19",
    konu: "Bilgisayar alımı",
    kalemler: [
      {
        malzemeAdi: "Masaüstü Bilgisayar",
        teknikOzellik: "Intel Core i7, 16 GB RAM",
        olcuBirimi: "Adet",
        miktar: 5,
      },
    ],
    selectedFirma: {
      unvan: "XYZ Teknoloji Ltd. Şti.",
      adres: "İnönü Cad. No:5",
      ilce: "Konak",
      il: "İzmir",
    },
    fiyatKomisyonu: [
      { komisyonGorevi: "Başkan", adSoyad: "Ahmet Yılmaz", unvan: "Bilgi İşlem Şefi" },
    ],
  };

  const normalize = normalizeSablonVeri(legacyVeri);
  assert.equal(normalize.kurum, "Örnek Belediye Başkanlığı");
  assert.equal(normalize.birim, "Bilgi İşlem Müdürlüğü");
  assert.equal(normalize.sayi, "2026/125");
  assert.equal(normalize.tarih, "19.12.2026");
  assert.equal(normalize.konu, "Bilgisayar alımı");
  assert.equal(normalize.kalemler[0]?.ad, "Masaüstü Bilgisayar");
  assert.equal(normalize.kalemler[0]?.ozellik, "Intel Core i7, 16 GB RAM");
  assert.equal(normalize.kalemler[0]?.miktar, "5");
  assert.equal(normalize.firma?.ad, "XYZ Teknoloji Ltd. Şti.");
  assert.equal(normalize.firma?.adres, "İnönü Cad. No:5");
  assert.equal(normalize.komisyon?.[0]?.gorev, "Başkan");
  assert.equal(normalize.komisyon?.[0]?.ad, "Ahmet Yılmaz");

  const html = renderIhtiyacListesiSablon("fiyat-mektup", legacyVeri, "Fiyat Araştırma Mektubu");
  assert.ok(html.includes('data-alan="kurum"'));
  assert.ok(html.includes("Örnek Belediye Başkanlığı"));
  assert.ok(html.includes('data-alan="tarih"'));
  assert.ok(html.includes("19.12.2026"));
  assert.ok(html.includes("Masaüstü Bilgisayar"));
  assert.ok(html.includes('data-alan="kgorev0"'));
  assert.ok(html.includes("Ahmet Yılmaz"));

  const doc = renderIhtiyacListesiSablonDocument("mektup", legacyVeri, "İhtiyaç Listesi");
  assert.ok(doc.includes("<!DOCTYPE html>"));
  assert.ok(doc.includes('<article class="kagit">'));
  assert.ok(doc.includes("İhtiyaç Listesi"));
  assert.ok(doc.includes("Masaüstü Bilgisayar"));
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

test("katalog şu an yalnızca ihtiyac-listesi şablonunu listeler", async () => {
  const catalog = new BuiltInTemplateCatalog();
  const list = await catalog.listAvailable();
  assert.deepEqual(list.map((x) => x.id), ["ihtiyac-listesi"]);
});
