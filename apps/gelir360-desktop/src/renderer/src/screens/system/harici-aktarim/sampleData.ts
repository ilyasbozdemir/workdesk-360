export const SAMPLE_DOGRUDA_TEMIN_JSON = JSON.stringify(
  {
    id: "dt_2025_2_183260",
    versiyon: "1.0",
    aktarimTarihi: "2025-10-22T10:00:00.000Z",
    dosyaBilgileri: {
      dosyaNo: "2025/2",
      dosyaAcilisTarihi: "2025-10-22",
      butceYili: "2025",
      butce: "Genel Bütçe",
      dogrudanTeminNumarasi: "2",
      ihaleTarihi: "2025-10-24",
      ihaleAsamasi: "Yaklaşık Maliyet / Teklif Toplama",
      isinAdi: "Su Sayacı Alımı",
      aciklama: "Ev Su Sayacı Alımı",
      ihalesiYapilacakBirim: "Fen İşleri Müdürlüğü",
      sunulacakMakam: "İdare Başkanlığı Makamına",
      ihtiyacYeri: "Ana Ambar / Merkez Depo",
      talepTarihSayisi: "2025/102",
      kurumsalKod: "57.31.__.__",
      fonksiyonelKod: "...",
      finansalKod: "",
      ihaleTipi: "Doğrudan Temin",
      alimTuru: "Mal Alımı",
      madde: "22/d*",
      teklifSozlesmeTuru: "Birim Fiyat",
      altYuklenici: "Hayır",
      kismiTeklif: "Hayır",
      fiyatFarkiDayanagi: "Fiyat Farkı Ödenmeyecek",
      yatirimProjeNo: "",
      avans: "Hayır",
      yaklasikMaliyetDurumu: "Burada Hesaplanacak",
      kdv: "Hariç",
      hesaplamaEsasi: "En düşük fiyat esasına göre",
      hesaplamada: "Sadece araştırma fiyatları dikkate alınacak",
      tibbiCihaz: "Hayır",
      irtibatYetkilisi: "Mehmet TEZCAN",
      sonTeklifVermeTarihSaati: "2025-10-24T14:30",
      tahminiBitisTarihi: "2025-10-24",
    },
    malzemeler: [
      {
        siraNo: 1,
        malzemeKodu: "SAYAC-01",
        malzemeAdi: "Ev Tipi Soğuk Su Sayacı",
        ozelligi: 'DN20 (3/4"), R160, Pirinç Gövde, Manyetik Korumalı',
        birimi: "Adet",
        kdvOrani: "20",
        miktar: 100,
        birimFiyat: 450.0,
        toplamTutar: 45000.0,
        fiyatKaynagi: "Anadolu Sayaç Ltd. Şti. (kazanan)",
        tasinirKodu: "150.01.02.04",
        okasKodu: "38411100-3",
      },
    ],
    teklifler: [
      {
        id: "tek_101",
        siraNo: 1,
        firma: "Anadolu Sayaç San. ve Tic. Ltd. Şti.",
        firmaNo: "F-101",
        vergiNo: "1234567890",
        iletisim: "0312 444 01 02 · info@anadolusayac.com",
        yer: "Yenimahalle / Ankara",
        yetkili: "Ali KAYA",
        istekTarihi: "2025-10-22",
        istekSekli: "E-posta",
        durum: "Kabul Edildi",
        teklifTarihi: "2025-10-23",
        tutarKdvHaric: 45000.0,
        kdvOrani: "20",
        gecerlilikGun: "30",
        not: "Nakliye ve ambar teslimi dahildir.",
        kalemFiyatlari: ["450.00"],
      },
      {
        id: "tek_102",
        siraNo: 2,
        firma: "Toros Vana ve Su Sistemleri A.Ş.",
        firmaNo: "F-102",
        vergiNo: "9876543210",
        iletisim: "0322 333 44 55 · satis@torosvana.com",
        yer: "Seyhan / Adana",
        yetkili: "Murat DEMİR",
        istekTarihi: "2025-10-22",
        istekSekli: "E-posta",
        durum: "Teklif Geldi",
        teklifTarihi: "2025-10-23",
        tutarKdvHaric: 48500.0,
        kdvOrani: "20",
        gecerlilikGun: "30",
        not: "Fabrika teslim fiyattır.",
        kalemFiyatlari: ["485.00"],
      },
    ],
    kazananFirmalar: [
      {
        firmaNo: "F-101",
        firmaUnvani: "Anadolu Sayaç San. ve Tic. Ltd. Şti.",
        iletisim: "0312 444 01 02",
        semtSehir: "Yenimahalle / Ankara",
        sozlesme: "24.10.2025 Tarihli Mal Alım Sözleşmesi",
      },
    ],
    komisyonlar: {
      yaklasikMaliyet: [
        {
          siraNo: 1,
          gorevi: "Başkan",
          adiSoyadi: "Mehmet TEZCAN",
          unvani: "Fen İşleri Md. Yrd.",
        },
        {
          siraNo: 2,
          gorevi: "Üye",
          adiSoyadi: "Mert DEMİR",
          unvani: "Tekniker",
        },
        {
          siraNo: 3,
          gorevi: "Üye",
          adiSoyadi: "Ali CAN",
          unvani: "Personel",
        },
      ],
      muayeneKabul: [
        {
          siraNo: 1,
          gorevi: "Başkan",
          adiSoyadi: "Mehmet TEZCAN",
          unvani: "Fen İşleri Md. Yrd.",
        },
        {
          siraNo: 2,
          gorevi: "Üye",
          adiSoyadi: "Habip GÜRDAĞ",
          unvani: "Ambar Sorumlusu",
        },
        {
          siraNo: 3,
          gorevi: "Üye",
          adiSoyadi: "Baskan Adı Soyadı",
          unvani: "Teknisyen",
        },
      ],
    },
    kabulTutanaklari: [
      {
        id: "kab_001",
        kabulTarihi: "2025-10-24",
        firma: "Anadolu Sayaç San. ve Tic. Ltd. Şti.",
        sayi: "2025/KT-02",
        teslimAlan: "Habip GÜRDAĞ",
        teslimYeri: "Ana Ambar / Merkez Depo",
        faturaTarihi: "2025-10-24",
        faturaNo: "ANS-2025-00412",
        not: "Sayım ve kalibrasyon kontrolü yapılarak eksiksiz teslim alındı.",
        malzemeler: [
          {
            siraNo: 1,
            malzemeAdi: "Ev Tipi Soğuk Su Sayacı",
            ozelligi: 'DN20 (3/4"), R160',
            birimi: "Adet",
            miktari: "100",
            teslimAlinan: "100",
            kabulMiktari: "100",
          },
        ],
      },
    ],
    sablon: {
      evrakSayisi: "E-2025/891",
      baskanAdi: "Ahmet YILMAZ",
      baskanUnvan: "İdare Yetkilisi",
      hazirlayanPersonelAdi: "Mehmet TEZCAN",
      hazirlayanPersonelUnvan: "Fen İşleri Şube Müdürü",
      onaylayanPersonelAdi: "Ahmet YILMAZ",
      onaylayanPersonelUnvan: "Harcama Yetkilisi",
    },
  },
  null,
  2,
);

export const SAMPLE_HARICI_DT_JSON = SAMPLE_DOGRUDA_TEMIN_JSON;

export const OFFICIAL_DOGRUDA_TEMIN_SCHEMA = {
  $schema: "https://json-schema.org/draft/2020-12/schema",
  $id: "https://example.local/dogrudan-temin/dosya.schema.json",
  title: "Doğrudan Temin - Tek / Çoklu Dosya JSON Şeması",
  description:
    "Uygulamanın kabul ettiği tekil veya toplu Doğrudan Temin JSON şeması. Çekirdek anahtarlar: f, mat, tek, win, con, yak, muay, kab, kfirma, kfirmaBilgi, sablon, ek. dosyaBilgileri / malzemeler / teklifler / kazananFirmalar / komisyonlar / kabulTutanaklari ise okunabilir kopyalardır.",
  anyOf: [
    { type: "object", required: ["f"] },
    { type: "object", required: ["dosyaBilgileri"] },
    { type: "object", required: ["files"] },
    { type: "array" },
  ],
};

export function downloadSampleJsonTemplate(): void {
  const sampleExport = {
    $schema: "https://example.local/dogrudan-temin/dosya.schema.json",
    aciklama:
      "Doğrudan Temin 360 - Tekil veya Toplu Dosya Şablonu. Bu şablonu kendi verilerinizle doldurup uygulamaya aktarabilirsiniz.",
    files: [
      {
        id: "dt_ornek_001",
        f: {
          "Dosya No": "2025/101",
          "Dosya Açılış Tarihi": "2025-10-24",
          "Bütçe Yılı": "2025",
          "Bütçe": "Genel Bütçe",
          "Doğrudan Temin Numarası": "101",
          "İhale Tarihi": "2025-10-24",
          "İhale Aşaması": "Teklif Toplama",
          "İşin Adı / Tanımı": "Örnek Mal Alımı",
          "Açıklama": "Belediyemiz veya Kurumumuz İhtiyacı İçin Malzeme Alımı",
          "İhalesi Yapılacak Birim": "Destek Hizmetleri Müdürlüğü",
          "Sunulacak Makam": "Başkanlık Makamına",
          "İhtiyaç Yeri": "Merkez Ambar",
          "İhale Tipi": "Doğrudan Temin",
          "Alım Türü": "Mal Alımı",
          "Madde": "22/d*",
          "Teklif ve Sözleşme Türü": "Birim Fiyat",
          "Alt yüklenici olacak mı": "Hayır",
          "Kısmi teklif verilecek mi": "Hayır",
          "Avans Verilecek mi": "Hayır",
          "Yaklaşık Maliyet": "Burada Hesaplanacak",
          "KDV": "Hariç",
          "Hesaplama Esası": "En düşük fiyat esasına göre",
          "Hesaplamada": "Sadece araştırma fiyatları dikkate alınacak",
          "Tıbbi Cihaz Alımı mı": "Hayır",
          "Son Teklif Verme Tarih/Saati": "2025-10-26T14:00",
          "Tahmini Bitiş Tarihi": "2025-10-26",
        },
        mat: [
          [
            "1",
            "MLZ-01",
            "Örnek Malzeme 1",
            "Özellik ve Teknik Detay",
            "Adet",
            "20",
            "10",
            "500.00",
            "Piyasa Araştırması",
          ],
          [
            "2",
            "MLZ-02",
            "Örnek Malzeme 2",
            "Özellik ve Teknik Detay",
            "Metre",
            "20",
            "50",
            "120.00",
            "Piyasa Araştırması",
          ],
        ],
        tek: [
          {
            firma: "A Firması Ltd. Şti.",
            firmaNo: "1001",
            vergiNo: "1234567890",
            durum: "Kabul Edildi",
            tutar: "11000",
            kalemler: ["500", "120"],
          },
          {
            firma: "B Firması A.Ş.",
            firmaNo: "1002",
            vergiNo: "9876543210",
            durum: "Teklif Geldi",
            tutar: "12500",
            kalemler: ["550", "140"],
          },
        ],
        yak: [
          ["1", "Komisyon Başkanı", "Ahmet YILMAZ", "Müdür"],
          ["2", "Üye", "Mehmet DEMİR", "Mühendis"],
          ["3", "Üye", "Ali KAYA", "Teknisyen"],
        ],
        muay: [
          ["1", "Başkan", "Ahmet YILMAZ", "Müdür"],
          ["2", "Üye", "Can ERTÜRK", "Memur"],
          ["3", "Üye", "Hasan YILDIZ", "Teknisyen"],
        ],
      },
    ],
  };

  const jsonStr = JSON.stringify(sampleExport, null, 2);
  const blob = new Blob([jsonStr], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "dogrudan-temin-ornek-sablon.json";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
