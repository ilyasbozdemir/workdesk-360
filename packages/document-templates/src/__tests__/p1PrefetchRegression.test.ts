// @vitest-environment node
/**
 * P1 prefetch regresyon testleri.
 *
 * Amaç:
 * - `resolveAntetSatirlari`, `resolveFormula` ve filtresiz `TANIM_Personel`
 *   ilk satır okumalarının prefetched bağlamla SQL tekrarı üretmediğini kanıtlamak.
 * - Prefetch alanları eksikse eski sorgu yolunun fallback olarak korunduğunu
 *   ve sonuçların birebir eşdeğer olduğunu doğrulamak.
 * - Gerçek SQLite (`node:sqlite`) üzerinde gerçek şemayla çözümleme yapıp
 *   normal yol sorgu sayısının `<= 10` kaldığını ölçmek.
 *
 * KAPSAM NOTU: Bu bir Node `node:sqlite` testidir; paketlenmiş Electron uygulaması
 * veya Electron runtime ölçümü değildir.
 */
import { describe, expect, it, vi } from "vitest";
import { resolveTemplateData } from "../resolver/mappingResolver";
import { resolveAntetSatirlari } from "../resolver/helpers/resolveAntetSatirlari";
import { resolveFormula } from "../resolver/helpers/resolveFormula";
import {
  type PrefetchedTableContext,
  resolveSingleColumn,
} from "../resolver/helpers/resolveSingleColumn";
import { SonAlimFiyatCetveliMapping } from "../templates/son-alim-fiyat-cetveli/data.mapping";
import { DogrudanTeminOnayBelgesiMapping } from "../templates/dogrudan-temin-onay-belgesi/data.mapping";
import { LuzumTeslimTesellumMapping } from "../templates/luzum-muzekkeresi-teslim-tesellum/data.mapping";
import { FiyatArastirmasiMapping } from "../templates/fiyat-arastirma-ve-birim-fiyat-teklif-mektubu/data.mapping";
import { YaklasikMaliyetCetveliMapping } from "../templates/yaklasik-maliyet-cetveli/data.mapping";

const KURUM_ROW = {
  id: 1,
  kurum_adi: "Güzelyurt Belediye Başkanlığı",
  ust_kurum_adi: "T.C.",
  makam_adi: "Güzelyurt Belediye Başkanlık Makamına",
  kurum_anteti: JSON.stringify(["T.C.", "GÜZELYURT BELEDİYE BAŞKANLIĞI"]),
  detsis_no: "96904102",
  detsis_kodu: "96904102",
  dtvt_kodu: "",
  logo_sol: "data:image/png;base64,SOL_LOGO_TEST",
  logo_sag: "data:image/png;base64,SAG_LOGO_TEST",
  adres: "Güzelyurt",
  telefon: "0 555 000 00 00",
  faks: "0 555 000 00 01",
  eposta: "test@example.com",
  kep_adresi: "test@hs01.kep.tr",
  web_sitesi: "https://example.com",
  sunulacak_makam_secimi: "makam",
  sunulacak_kurum_adi: "",
  makam_adi_custom: "",
  is_deleted: 0,
};

const DOSYA_ROW = {
  id: 42,
  temin_no: "2026/42",
  evrak_sayisi: "",
  konu: "Bilgisayar ve Yazılım Alımı",
  isin_aciklamasi: "Müdürlük ihtiyacı için 10 adet bilgisayar alımı",
  yaklasik_maliyet: 185000,
  odenek_tutari: 185000,
  ekonomik_kod: "03.2.1.01",
  butce_tertibi: "03.2.1.01",
  butce_kodu: "03.2.1.01",
  fiyat_farki_dayanagi: "Verilmeyecektir",
  ihale_sekli: "4734 SK 22/d",
  tur: "mal",
  butce_yili: 2026,
  dosya_acilis_tarihi: "2026-06-15",
  temin_tarihi: "2026-06-15",
  onay_tarihi: "2026-06-15",
  hazirlayan_personel_id: 10,
  talep_eden_personel_id: 11,
  onay_personel_id: 20,
  sunan_personel_id: 12,
  irtibat_yetkilisi_id: 13,
  gerceklestirme_gorevlisi_id: 14,
  muhasebe_yetkilisi_id: 15,
  mutemet_id: 16,
  birim_id: 3,
  firma_id: 5,
  avans_verilecek_mi: 0,
  yatirim_proje_no: null,
  sunulacak_makam: "Güzelyurt Belediye Başkanlık Makamına",
  ihale_adi: "Bilgisayar Alımı",
  kdv_orani: 20,
  teslim_tarihi: "2026-07-15",
  teslim_gun: 30,
  temin_sekli: "Doğrudan Temin",
  hizmet_yeri: "Güzelyurt",
  hesaplama_esasi: "ortalama",
  maliyet_cetveli_tarihi: "2026-06-15",
  sozlesme_tarihi: "2026-06-20",
  antet_ek_satir: "",
  antet_birim_gosterilsin: 1,
  harcama_birimi: "Fen İşleri Müdürlüğü",
  birim: "Fen İşleri Müdürlüğü",
  ihtiyac_yeri: "Fen İşleri Müdürlüğü",
  kdv: "20",
  yaklasik_maliyet_hesaplamasi: "ortalama",
  is_deleted: 0,
  created_at: "2026-06-15T10:00:00.000Z",
  updated_at: "2026-06-15T10:00:00.000Z",
};

const BIRIM_ROW = {
  id: 3,
  ad: "Fen İşleri Müdürlüğü",
  birim_adi: "Fen İşleri Müdürlüğü",
  kisa_ad: "FİM",
  antet_ek_satir: "Fen İşleri Müdürlüğü",
  sunum_makami: "FEN İŞLERİ MÜDÜRLÜĞÜNE",
  ihtiyac_yeri_eki: "Fen İşleri Müdürlüğünde",
  harcama_yetkilisi_id: 20,
  harcama_yetkilisi_unvan: "Belediye Başkanı",
  gerceklestirme_gorevlisi_id: 14,
  gerceklestirme_gorevlisi_unvan: "Memur",
  detsis_kodu: "96904102",
  dtvt_kodu: "",
  aktif_mi: 1,
};

const PERSONEL_ROWS = [
  {
    id: 10,
    ad_soyad: "Ali CAN",
    unvan: "Fen İşleri Teknisyeni",
    gorev: "Teknisyen",
    telefon: "111",
    eposta: "a@b.c",
    birim: "Fen İşleri Müdürlüğü",
    birim_id: 3,
  },
  {
    id: 11,
    ad_soyad: "Talep Eden",
    unvan: "Şef",
    gorev: "Şef",
    telefon: "112",
    eposta: "b@b.c",
    birim: "Fen İşleri Müdürlüğü",
    birim_id: 3,
  },
  {
    id: 12,
    ad_soyad: "Sunan Personel",
    unvan: "Müdür",
    gorev: "Müdür",
    telefon: "113",
    eposta: "c@b.c",
    birim: "Fen İşleri Müdürlüğü",
    birim_id: 3,
  },
  {
    id: 13,
    ad_soyad: "İrtibat Yetkilisi",
    unvan: "Memur",
    gorev: "Memur",
    telefon: "114",
    eposta: "d@b.c",
    birim: "Fen İşleri Müdürlüğü",
    birim_id: 3,
  },
  {
    id: 14,
    ad_soyad: "Gerçekleştirme Görevlisi",
    unvan: "Memur",
    gorev: "Memur",
    telefon: "115",
    eposta: "e@b.c",
    birim: "Fen İşleri Müdürlüğü",
    birim_id: 3,
  },
  {
    id: 15,
    ad_soyad: "Muhasebe Yetkilisi",
    unvan: "Muhasebe",
    gorev: "Muhasebe",
    telefon: "116",
    eposta: "f@b.c",
    birim: "Fen İşleri Müdürlüğü",
    birim_id: 3,
  },
  {
    id: 16,
    ad_soyad: "Mutemet",
    unvan: "Mutemet",
    gorev: "Mutemet",
    telefon: "117",
    eposta: "g@b.c",
    birim: "Fen İşleri Müdürlüğü",
    birim_id: 3,
  },
  {
    id: 20,
    ad_soyad: "Baskan Adı Soyadı",
    unvan: "Belediye Başkanı",
    gorev: "Harcama Yetkilisi",
    telefon: "118",
    eposta: "h@b.c",
    birim: "Fen İşleri Müdürlüğü",
    birim_id: 3,
  },
];

const KOMISYON_ROWS = [
  {
    id: 1,
    temin_dosya_id: 42,
    personel_id: 10,
    ad_soyad: "Ali CAN",
    unvan: "Fen İşleri Teknisyeni",
    gorev: "Üye",
    birim: "Fen İşleri Müdürlüğü",
    komisyon_id: 1,
    komisyon_turu: "Piyasa Araştırma",
    belgede_goster: 1,
    belge_kapsami: "fiyat",
  },
  {
    id: 2,
    temin_dosya_id: 42,
    personel_id: 20,
    ad_soyad: "Baskan Adı Soyadı",
    unvan: "Belediye Başkanı",
    gorev: "Başkan",
    birim: "Fen İşleri Müdürlüğü",
    komisyon_id: 2,
    komisyon_turu: "Muayene Kabul",
    belgede_goster: 1,
    belge_kapsami: "muayene",
  },
];

function createEnrichedExecutor() {
  const executed: string[] = [];
  const executor = vi.fn(async (sql: string, params: any[]): Promise<any[]> => {
    const s = sql.replace(/\s+/g, " ").trim();
    executed.push(s);
    if (/FROM DATA_TeminDosyasi/.test(s)) {
      if (/JOIN/.test(s)) {
        return [
          {
            ...DOSYA_ROW,
            ...BIRIM_ROW,
            dosya_antet: "",
            birim_antet: BIRIM_ROW.antet_ek_satir,
            harcama_birimi: BIRIM_ROW.birim_adi,
            antet_birim_gosterilsin: 1,
          },
        ];
      }
      if (/WHERE id = \?/.test(s)) return [DOSYA_ROW];
      if (/WHERE temin_dosya_id = \?/.test(s)) return [];
      return [DOSYA_ROW];
    }
    if (/FROM TANIM_Kurum/.test(s)) return [KURUM_ROW];
    if (/FROM TANIM_Personel/.test(s)) {
      if (/WHERE id IN/.test(s)) {
        return PERSONEL_ROWS.filter((p) => params.includes(p.id));
      }
      if (/WHERE id = \?/.test(s)) {
        return PERSONEL_ROWS.filter((p) => Number(params[0]) === p.id);
      }
      return PERSONEL_ROWS;
    }
    if (/FROM TANIM_Firma/.test(s)) {
      if (/WHERE id = \?/.test(s)) {
        return [{
          id: 5,
          unvan: "Alfa Teknoloji A.Ş.",
          adres: "Adres",
          sehir: "Konya",
          vergi_no: "123",
          telefon: "222",
          eposta: "f@b.c",
        }];
      }
      return [];
    }
    if (/FROM TANIM_Birim/.test(s)) return [BIRIM_ROW];
    if (/FROM DATA_TeminKomisyon/.test(s)) {
      if (/LEFT JOIN TANIM_Komisyon/.test(s)) {
        return KOMISYON_ROWS.map((c) => ({
          ...c,
          resolved_ad_soyad: c.ad_soyad,
          resolved_unvan: c.unvan,
          komisyon_turu_adi: c.komisyon_turu,
          komisyon_tur_kodu: "1",
        }));
      }
      return KOMISYON_ROWS;
    }
    if (/FROM DATA_TeminKalem/.test(s) || /FROM TANIM_Kalem/.test(s)) return [];
    if (/FROM settings/.test(s) || /FROM TANIM_Ayar/.test(s)) return [];
    if (/FROM DATA_TeminBelgeSnapshot/.test(s)) return [];
    return [];
  });
  return { executor, executed };
}

describe("P1 prefetch regresyonları", () => {
  it("resolveAntetSatirlari prefetched kurum/dosya/birim satırlarıyla 0 SQL kullanır ve eski yol ile eşdeğerdir", async () => {
    const legacyExecutor = vi.fn(async (sql: string): Promise<any[]> => {
      if (/FROM TANIM_Kurum/.test(sql)) return [KURUM_ROW];
      if (/FROM DATA_TeminDosyasi d/.test(sql)) {
        return [
          {
            dosya_antet: "",
            birim_antet: BIRIM_ROW.antet_ek_satir,
            birim_adi: BIRIM_ROW.birim_adi,
            harcama_birimi: BIRIM_ROW.birim_adi,
            antet_birim_gosterilsin: 1,
          },
        ];
      }
      return [];
    });

    const prefetchExecutor = vi.fn(async (): Promise<any[]> => {
      throw new Error("prefetch isabetinde SQL çalışmamalı");
    });

    const prefetched = {
      kurumRow: KURUM_ROW,
      dosyaRow: DOSYA_ROW,
      birimById: new Map([[3, BIRIM_ROW]]),
    };

    const optimized = await resolveAntetSatirlari(
      42,
      prefetchExecutor,
      undefined,
      prefetched,
    );
    const legacy = await resolveAntetSatirlari(42, legacyExecutor);

    expect(optimized).toEqual(legacy);
    expect(optimized).toEqual([
      "T.C.",
      "GÜZELYURT BELEDİYE BAŞKANLIĞI",
      "Fen İşleri Müdürlüğü",
    ]);
    expect(prefetchExecutor).not.toHaveBeenCalled();
  });

  it("resolveAntetSatirlari antet_birim_gosterilsin=0 durumunda prefetch ile birim satırı eklemez", async () => {
    const executor = vi.fn(async (): Promise<any[]> => {
      throw new Error("SQL çalışmamalı");
    });
    const lines = await resolveAntetSatirlari(42, executor, undefined, {
      kurumRow: KURUM_ROW,
      dosyaRow: { ...DOSYA_ROW, antet_birim_gosterilsin: 0 },
      birimById: new Map([[3, BIRIM_ROW]]),
    });

    expect(lines).toEqual(["T.C.", "GÜZELYURT BELEDİYE BAŞKANLIĞI"]);
    expect(executor).not.toHaveBeenCalled();
  });

  it("resolveAntetSatirlari eksik prefetch kolonunda fallback SQL çalıştırır ve doğru sonucu korur", async () => {
    const { kurum_anteti: _omitKurumAnteti, ...kurumWithoutAnteti } = KURUM_ROW;
    const { antet_birim_gosterilsin: _omitGoster, ...dosyaWithoutGoster } =
      DOSYA_ROW;
    const executed: string[] = [];
    const executor = vi.fn(async (sql: string): Promise<any[]> => {
      executed.push(sql.replace(/\s+/g, " ").trim());
      if (
        /SELECT kurum_anteti, ust_kurum_adi, kurum_adi FROM TANIM_Kurum/.test(
          sql,
        )
      ) {
        return [KURUM_ROW];
      }
      if (/FROM DATA_TeminDosyasi d/.test(sql)) {
        return [
          {
            dosya_antet: "",
            birim_antet: BIRIM_ROW.antet_ek_satir,
            birim_adi: BIRIM_ROW.birim_adi,
            harcama_birimi: BIRIM_ROW.birim_adi,
            antet_birim_gosterilsin: 1,
          },
        ];
      }
      return [];
    });

    const lines = await resolveAntetSatirlari(42, executor, undefined, {
      kurumRow: kurumWithoutAnteti,
      dosyaRow: dosyaWithoutGoster,
      birimById: new Map([[3, BIRIM_ROW]]),
    });

    expect(lines).toEqual([
      "T.C.",
      "GÜZELYURT BELEDİYE BAŞKANLIĞI",
      "Fen İşleri Müdürlüğü",
    ]);
    expect(
      executed.some((s) =>
        s.includes(
          "SELECT kurum_anteti, ust_kurum_adi, kurum_adi FROM TANIM_Kurum",
        )
      ),
    ).toBe(true);
    expect(executed.some((s) => s.includes("FROM DATA_TeminDosyasi d"))).toBe(
      true,
    );
  });

  it("resolveFormula prefetched satırlardan tokenları 0 SQL ile çözer ve eski yolla eşdeğerdir", async () => {
    const formul =
      "{{DATA_TeminDosyasi.butce_yili}}-{{DATA_TeminDosyasi.temin_no}}-{{TANIM_Kurum.detsis_kodu}}";
    const legacyExecutor = vi.fn(async (sql: string): Promise<any[]> => {
      if (/FROM DATA_TeminDosyasi/.test(sql)) {
        return [{ butce_yili: 2026, temin_no: "2026/42" }];
      }
      if (/FROM TANIM_Kurum/.test(sql)) return [{ detsis_kodu: "96904102" }];
      return [];
    });
    const prefetchExecutor = vi.fn(async (): Promise<any[]> => {
      throw new Error("prefetch isabetinde SQL çalışmamalı");
    });

    const optimized = await resolveFormula(formul, 42, prefetchExecutor, {
      dosyaRow: DOSYA_ROW,
      kurumRow: KURUM_ROW,
    });
    const legacy = await resolveFormula(formul, 42, legacyExecutor);

    expect(optimized).toBe("2026-2026/42-96904102");
    expect(optimized).toBe(legacy);
    expect(prefetchExecutor).not.toHaveBeenCalled();
  });

  it("resolveFormula prefetch kolonu eksikse fallback sorgusuna döner; temin_no_clean biçimi korunur", async () => {
    const executed: string[] = [];
    const executor = vi.fn(async (sql: string): Promise<any[]> => {
      executed.push(sql.replace(/\s+/g, " ").trim());
      if (/FROM TANIM_Kurum/.test(sql)) return [{ detsis_kodu: "96904102" }];
      return [];
    });
    const { detsis_kodu: _omit, ...kurumWithoutDetsis } = KURUM_ROW;

    const clean = await resolveFormula(
      "{{DATA_TeminDosyasi.temin_no_clean}}",
      42,
      executor,
      { dosyaRow: DOSYA_ROW, kurumRow: KURUM_ROW },
    );
    expect(clean).toBe("202642");
    expect(executed).toHaveLength(0);

    const fallback = await resolveFormula(
      "{{TANIM_Kurum.detsis_kodu}}",
      42,
      executor,
      { dosyaRow: DOSYA_ROW, kurumRow: kurumWithoutDetsis },
    );
    expect(fallback).toBe("96904102");
    expect(executed).toContain("SELECT detsis_kodu FROM TANIM_Kurum LIMIT 1");
  });

  it("filtresiz TANIM_Personel ilk satırı prefetch ile 0 SQL, eski yolla eşdeğer çözülür", async () => {
    const prefetched: PrefetchedTableContext = {
      dosyaRow: null,
      kurumRow: null,
      personelById: new Map(),
      firmaById: new Map(),
      birimById: new Map(),
      personelFirstRow: PERSONEL_ROWS[0],
      personelFirstRowLoaded: true,
    };

    const prefetchExecutor = vi.fn(async (): Promise<any[]> => {
      throw new Error("prefetch isabetinde SQL çalışmamalı");
    });
    const legacyExecutor = vi.fn(
      async (sql: string, _params: any[]): Promise<any[]> => {
        const col = sql.match(
          /SELECT (\w+) AS res_val FROM TANIM_Personel LIMIT 1/i,
        )?.[1];
        return col ? [{ res_val: (PERSONEL_ROWS[0] as any)[col] }] : [];
      },
    );

    for (
      const [sutun, expected] of [
        ["ad_soyad", "Ali CAN"],
        ["unvan", "Fen İşleri Teknisyeni"],
        ["telefon", "111"],
        ["eposta", "a@b.c"],
      ] as const
    ) {
      const optimizedPayload: Record<string, any> = {};
      const legacyPayload: Record<string, any> = {};
      await resolveSingleColumn(
        { tablo: "TANIM_Personel", sutun },
        "hazirlayanPersonel",
        42,
        prefetchExecutor,
        optimizedPayload,
        prefetched,
      );
      await resolveSingleColumn(
        { tablo: "TANIM_Personel", sutun },
        "hazirlayanPersonel",
        42,
        legacyExecutor,
        legacyPayload,
      );
      expect(optimizedPayload.hazirlayanPersonel).toBe(expected);
      expect(optimizedPayload.hazirlayanPersonel).toBe(
        legacyPayload.hazirlayanPersonel,
      );
    }
    expect(prefetchExecutor).not.toHaveBeenCalled();
  });

  it("TANIM_Personel prefetch satırında kolon yoksa veya tablo boşsa fallback güvenliği korunur", async () => {
    const executor = vi.fn(async (sql: string): Promise<any[]> => {
      if (/SELECT telefon AS res_val FROM TANIM_Personel LIMIT 1/.test(sql)) {
        return [{ res_val: "999" }];
      }
      return [];
    });

    // Kolon eksikse eski sorgu yolu devreye girer
    const payloadMissing: Record<string, any> = {};
    await resolveSingleColumn(
      { tablo: "TANIM_Personel", sutun: "telefon" },
      "telefon",
      42,
      executor,
      payloadMissing,
      {
        dosyaRow: null,
        kurumRow: null,
        personelById: new Map(),
        firmaById: new Map(),
        birimById: new Map(),
        personelFirstRow: { ad_soyad: "Eksik Kolon" },
        personelFirstRowLoaded: true,
      },
    );
    expect(payloadMissing.telefon).toBe("999");
    expect(executor).toHaveBeenCalledTimes(1);

    // Tablo boşsa prefetch başarılı kabul edilir ve ek SQL atılmaz; eski yol da boş sonuçta aynı varsayılanı üretir
    executor.mockClear();
    const payloadEmpty: Record<string, any> = {};
    await resolveSingleColumn(
      { tablo: "TANIM_Personel", sutun: "telefon" },
      "telefon",
      42,
      executor,
      payloadEmpty,
      {
        dosyaRow: null,
        kurumRow: null,
        personelById: new Map(),
        firmaById: new Map(),
        birimById: new Map(),
        personelFirstRow: null,
        personelFirstRowLoaded: true,
      },
    );
    expect(payloadEmpty.telefon).toBe("");
    expect(executor).not.toHaveBeenCalled();

    const legacyEmptyExecutor = vi.fn(async (): Promise<any[]> => []);
    const legacyEmptyPayload: Record<string, any> = {};
    await resolveSingleColumn(
      { tablo: "TANIM_Personel", sutun: "telefon" },
      "telefon",
      42,
      legacyEmptyExecutor,
      legacyEmptyPayload,
    );
    expect(payloadEmpty.telefon).toBe(legacyEmptyPayload.telefon);
    expect(legacyEmptyExecutor).toHaveBeenCalledTimes(1);
  });

  it("Son Alım Fiyat Cetveli doğrudan TANIM_Personel kolonlarını tek prefetch sorgusuyla çözer", async () => {
    const { executor, executed } = createEnrichedExecutor();
    const result = await resolveTemplateData(
      SonAlimFiyatCetveliMapping,
      42,
      executor,
      "son-alim-fiyat-cetveli",
    );

    expect(executed.filter((s) => s === "SELECT * FROM TANIM_Personel LIMIT 1"))
      .toHaveLength(1);
    expect(
      executed.filter((s) =>
        /SELECT (ad_soyad|unvan|telefon|eposta) AS res_val FROM TANIM_Personel LIMIT 1/i
          .test(s)
      ),
    ).toEqual([]);
    expect(executed.length).toBeLessThanOrEqual(10);
    expect(result.hazirlayanPersonelAdi).toBe("Ali CAN");
    expect(result.hazirlayanPersonelUnvan).toBe("Fen İşleri Teknisyeni");
    expect(result.hazirlayanTelefon).toBe("111");
    expect(result.hazirlayanEposta).toBe("a@b.c");
    expect(result.kurumAdres).toBe("Güzelyurt");
    expect(result.kurumWeb).toBe("https://example.com");
  });

  it("Luzum Muzekkeresi formül ve antet sorgularını prefetch ile tekrarlamaz", async () => {
    const { executor, executed } = createEnrichedExecutor();
    const result = await resolveTemplateData(
      LuzumTeslimTesellumMapping,
      42,
      executor,
      "luzum-muzekkeresi-teslim-tesellum",
    );

    expect(result.dosyaNumarasi).toBe("2026-2026/42");
    expect(result.isinAdi).toBe("Bilgisayar ve Yazılım Alımı");
    expect(result.yukleniciFirma).toBe("Alfa Teknoloji A.Ş.");
    expect(executed.length).toBeLessThanOrEqual(8);
    expect(
      executed.some((s) =>
        /SELECT (butce_yili|temin_no) FROM DATA_TeminDosyasi/i.test(s)
      ),
    ).toBe(false);
    expect(
      executed.some((s) =>
        /SELECT kurum_anteti, ust_kurum_adi, kurum_adi FROM TANIM_Kurum/i.test(
          s,
        )
      ),
    ).toBe(false);
    expect(
      executed.some((s) =>
        /FROM DATA_TeminDosyasi d\s+LEFT JOIN TANIM_Birim/i.test(s)
      ),
    ).toBe(false);
  });

  it("TANIM_Kurum boşken FiyatArastirmasiMapping tekil kolon/fallback sorguları üretmez (19/6 -> 0 tekil)", async () => {
    const { executor: enrichedExecutor, executed: baseExecuted } =
      createEnrichedExecutor();
    const executed: string[] = [];
    const executor = vi.fn(
      async (sql: string, params: any[]): Promise<any[]> => {
        const s = sql.replace(/\s+/g, " ").trim();
        executed.push(s);
        if (/FROM TANIM_Kurum/.test(s)) return [];
        return enrichedExecutor(sql, params);
      },
    );

    const result = await resolveTemplateData(
      FiyatArastirmasiMapping,
      42,
      executor,
      "fiyat-arastirma-mektubu",
    );

    // İlk boş fallback sorgusu tabloda kurum satırı olmadığını bir kez doğrular;
    // sonraki tekil kolon ve tekrar eden fallback sorguları atılmaz.
    expect(
      executed.filter((s) => /SELECT .+ AS res_val FROM TANIM_Kurum/i.test(s)),
    ).toEqual([]);
    expect(
      executed.filter((s) => /^SELECT \* FROM TANIM_Kurum LIMIT 1$/i.test(s)),
    ).toHaveLength(1);
    expect(
      executed.filter((s) =>
        /SELECT kurum_adi, ust_kurum_adi, makam_adi, sunulacak_makam_secimi/i
          .test(s)
      ),
    ).toEqual([]);
    // Prefetch'in kendisi bir kez çalışır; ayarlar logo fallback'i korunur.
    expect(
      executed.filter((s) =>
        s ===
          "SELECT * FROM TANIM_Kurum WHERE COALESCE(is_deleted, 0) = 0 ORDER BY id ASC LIMIT 1"
      ),
    ).toHaveLength(1);
    expect(executed.some((s) => /FROM settings/.test(s))).toBe(true);
    expect(executed.length).toBeLessThanOrEqual(10);
    expect(result.kurumAdres).toBe("");
    expect(result.kurumTelefon).toBe("");
    expect(result.kurumEposta).toBe("");
    expect(result.kurumFaks).toBe("");
    expect(result.kurumKep).toBe("");
    expect(result.sunulacakMakamAdi).toBe(DOSYA_ROW.sunulacak_makam);
    expect(result.evrakSayisi).toBe("96904102-934.01-2026/42");
    expect(baseExecuted.length).toBeGreaterThan(0);
  });

  it("TANIM_Kurum boşken ust_kurum_adi/kurum_adi/makam_adi tekil sorguları atılmaz ve antet fallback korunur", async () => {
    const { executor: enrichedExecutor } = createEnrichedExecutor();
    const executed: string[] = [];
    const executor = vi.fn(
      async (sql: string, params: any[]): Promise<any[]> => {
        const s = sql.replace(/\s+/g, " ").trim();
        executed.push(s);
        if (/FROM TANIM_Kurum/.test(s)) return [];
        return enrichedExecutor(sql, params);
      },
    );

    const result = await resolveTemplateData(
      YaklasikMaliyetCetveliMapping,
      42,
      executor,
      "yaklasik-maliyet-cetveli",
    );

    expect(executed).not.toContain(
      "SELECT ust_kurum_adi AS res_val FROM TANIM_Kurum LIMIT 1",
    );
    expect(executed).not.toContain(
      "SELECT kurum_adi AS res_val FROM TANIM_Kurum LIMIT 1",
    );
    expect(executed).not.toContain(
      "SELECT makam_adi AS res_val FROM TANIM_Kurum LIMIT 1",
    );
    expect(
      executed.filter((s) =>
        /SELECT kurum_anteti, ust_kurum_adi, kurum_adi FROM TANIM_Kurum/i.test(
          s,
        )
      ),
    ).toHaveLength(1);
    // Zorunlu settings + birim antet fallback zinciri hâlâ çalışır.
    expect(
      executed.some((s) =>
        /FROM settings WHERE key IN \("institutionLetterhead"/.test(s)
      ),
    ).toBe(true);
    expect(result.kurumUst).toBe("");
    expect(result.kurumAdi).toBe("");
    expect(result.mudurluk).toBe("");
    expect(Array.isArray(result.antetSatirlari)).toBe(true);
    expect(result.antetSatirlari[0]).toBe("T.C.");
  });

  it("prefetch aktif kurum bulamazsa filtresiz fallback satırı korunur ve tekrar sorgulanmaz", async () => {
    const { executor: enrichedExecutor } = createEnrichedExecutor();
    const executed: string[] = [];
    const executor = vi.fn(
      async (sql: string, params: any[]): Promise<any[]> => {
        const s = sql.replace(/\s+/g, " ").trim();
        executed.push(s);
        if (/FROM TANIM_Kurum/.test(s)) {
          if (/WHERE COALESCE\(is_deleted, 0\) = 0/.test(s)) return [];
          return [KURUM_ROW];
        }
        return enrichedExecutor(sql, params);
      },
    );

    const result = await resolveTemplateData(
      FiyatArastirmasiMapping,
      42,
      executor,
      "fiyat-arastirma-mektubu",
    );

    expect(result.kurumAdres).toBe(KURUM_ROW.adres);
    expect(result.kurumTelefon).toBe(KURUM_ROW.telefon);
    expect(result.kurumEposta).toBe(KURUM_ROW.eposta);
    expect(result.kurumFaks).toBe(KURUM_ROW.faks);
    expect(result.kurumKep).toBe(KURUM_ROW.kep_adresi);
    expect(result.evrakSayisi).toBe("96904102-934.01-2026/42");
    expect(
      executed.filter((s) => /SELECT .+ AS res_val FROM TANIM_Kurum/i.test(s)),
    ).toEqual([]);
    expect(
      executed.filter((s) => /^SELECT \* FROM TANIM_Kurum LIMIT 1$/i.test(s)),
    ).toHaveLength(1);
  });

  it("TANIM_Kurum prefetch hata verirse eski tekil kolon fallback yolu korunur", async () => {
    const { executor: enrichedExecutor } = createEnrichedExecutor();
    const executed: string[] = [];
    const executor = vi.fn(
      async (sql: string, params: any[]): Promise<any[]> => {
        const s = sql.replace(/\s+/g, " ").trim();
        executed.push(s);
        if (/FROM TANIM_Kurum/.test(s)) {
          if (/ORDER BY id ASC LIMIT 1/.test(s)) {
            throw new Error("prefetch başarısız");
          }
          if (s === "SELECT kurum_adi AS res_val FROM TANIM_Kurum LIMIT 1") {
            return [{ res_val: "Yedek Kurum" }];
          }
          return [];
        }
        return enrichedExecutor(sql, params);
      },
    );

    const result = await resolveTemplateData(
      YaklasikMaliyetCetveliMapping,
      42,
      executor,
      "yaklasik-maliyet-cetveli",
    );

    expect(executed).toContain(
      "SELECT kurum_adi AS res_val FROM TANIM_Kurum LIMIT 1",
    );
    expect(result.kurumAdi).toBe("Yedek Kurum");
  });

  it("kurum/dosya kayıtları yoksa zorunlu fallback ve varsayılan değerler korunur", async () => {
    const executed: string[] = [];
    const executor = vi.fn(async (sql: string): Promise<any[]> => {
      executed.push(sql.replace(/\s+/g, " ").trim());
      return [];
    });
    const lines = await resolveAntetSatirlari(42, executor, undefined, {
      kurumRow: null,
      dosyaRow: null,
    });

    expect(lines).toEqual(["T.C."]);
    expect(executed.some((s) => s.includes("FROM TANIM_Kurum"))).toBe(true);
    expect(executed.some((s) => s.includes("FROM settings"))).toBe(true);

    // Kurum yoksa dosyadaki birimin DETSİS kodu zorunlu fallback olarak kullanılır
    const { executor: fallbackExecutor } = createEnrichedExecutor();
    const fallbackWithEmptyKurum = await resolveTemplateData(
      DogrudanTeminOnayBelgesiMapping,
      42,
      async (sql: string, params: any[]) => {
        if (/FROM TANIM_Kurum/.test(sql)) return [];
        return fallbackExecutor(sql, params);
      },
      "dogrudan-temin-onay-belgesi",
    );
    expect(fallbackWithEmptyKurum.evrakSayisi).toBe("96904102-934.01-2026/42");
    expect(fallbackWithEmptyKurum.kurumAdi).toBe("");

    // Kurum ve birim DETSİS kodu da yoksa standart varsayılan kod kullanılır
    const { executor: fullyEmptyExecutor } = createEnrichedExecutor();
    const fallbackWithoutAnyDetsis = await resolveTemplateData(
      DogrudanTeminOnayBelgesiMapping,
      42,
      async (sql: string, params: any[]) => {
        if (/FROM TANIM_Kurum/.test(sql)) return [];
        if (/FROM TANIM_Birim/.test(sql)) return [];
        if (/FROM DATA_TeminDosyasi d/.test(sql)) return [];
        return fullyEmptyExecutor(sql, params);
      },
      "dogrudan-temin-onay-belgesi",
    );
    expect(fallbackWithoutAnyDetsis.evrakSayisi).toBe("10234521-934.01-2026/42");
  });

  it("gerçek SQLite (node:sqlite) üzerinde onay belgesi ve son alım fiyat cetveli <= 10 sorguda çözülür", async () => {
    const { DatabaseSync: Db } = await import("node:sqlite");
    const db = new Db(":memory:");
    try {
      db.exec(`
        CREATE TABLE TANIM_Kurum (
          id INTEGER PRIMARY KEY, kurum_adi TEXT, ust_kurum_adi TEXT, makam_adi TEXT,
          kurum_anteti TEXT, detsis_no TEXT, detsis_kodu TEXT, dtvt_kodu TEXT,
          logo_sol TEXT, logo_sag TEXT, adres TEXT, telefon TEXT, faks TEXT,
          eposta TEXT, kep_adresi TEXT, web_sitesi TEXT, sunulacak_makam_secimi TEXT,
          sunulacak_kurum_adi TEXT, makam_adi_custom TEXT, is_deleted INTEGER DEFAULT 0
        );
        CREATE TABLE TANIM_Birim (
          id INTEGER PRIMARY KEY, ad TEXT, birim_adi TEXT, kisa_ad TEXT,
          antet_ek_satir TEXT, sunum_makami TEXT, ihtiyac_yeri_eki TEXT,
          harcama_yetkilisi_id INTEGER, harcama_yetkilisi_unvan TEXT,
          gerceklestirme_gorevlisi_id INTEGER, gerceklestirme_gorevlisi_unvan TEXT,
          detsis_kodu TEXT, dtvt_kodu TEXT, aktif_mi INTEGER DEFAULT 1
        );
        CREATE TABLE TANIM_Personel (
          id INTEGER PRIMARY KEY, ad_soyad TEXT, unvan TEXT, gorev TEXT,
          telefon TEXT, eposta TEXT, birim TEXT, birim_id INTEGER, aktif_mi INTEGER DEFAULT 1
        );
        CREATE TABLE TANIM_Firma (
          id INTEGER PRIMARY KEY, unvan TEXT, adres TEXT, sehir TEXT,
          vergi_no TEXT, telefon TEXT, eposta TEXT
        );
        CREATE TABLE TANIM_Komisyon (id INTEGER PRIMARY KEY, ad TEXT, tur TEXT);
        CREATE TABLE TANIM_Kalem (
          id INTEGER PRIMARY KEY, kalem_adi TEXT, tasinir_kodu TEXT, ozelligi TEXT
        );
        CREATE TABLE DATA_TeminDosyasi (
          id INTEGER PRIMARY KEY, temin_no TEXT, evrak_sayisi TEXT, konu TEXT,
          isin_aciklamasi TEXT, yaklasik_maliyet REAL, odenek_tutari REAL,
          ekonomik_kod TEXT, butce_tertibi TEXT, butce_kodu TEXT,
          fiyat_farki_dayanagi TEXT, ihale_sekli TEXT, tur TEXT, butce_yili INTEGER,
          dosya_acilis_tarihi TEXT, temin_tarihi TEXT, onay_tarihi TEXT,
          hazirlayan_personel_id INTEGER, talep_eden_personel_id INTEGER,
          onay_personel_id INTEGER, sunan_personel_id INTEGER,
          irtibat_yetkilisi_id INTEGER, gerceklestirme_gorevlisi_id INTEGER,
          muhasebe_yetkilisi_id INTEGER, mutemet_id INTEGER, birim_id INTEGER,
          firma_id INTEGER, avans_verilecek_mi INTEGER, yatirim_proje_no TEXT,
          sunulacak_makam TEXT, ihale_adi TEXT, kdv_orani REAL, teslim_tarihi TEXT,
          teslim_gun INTEGER, temin_sekli TEXT, hizmet_yeri TEXT,
          hesaplama_esasi TEXT, maliyet_cetveli_tarihi TEXT, sozlesme_tarihi TEXT,
          antet_ek_satir TEXT, antet_birim_gosterilsin INTEGER, harcama_birimi TEXT,
          birim TEXT, ihtiyac_yeri TEXT, kdv TEXT, yaklasik_maliyet_hesaplamasi TEXT,
          is_deleted INTEGER DEFAULT 0, created_at TEXT, updated_at TEXT
        );
        CREATE TABLE DATA_TeminKomisyon (
          id INTEGER PRIMARY KEY, temin_dosya_id INTEGER, personel_id INTEGER,
          ad_soyad TEXT, unvan TEXT, gorev TEXT, birim TEXT, komisyon_id INTEGER,
          komisyon_turu TEXT, belgede_goster INTEGER, belge_kapsami TEXT
        );
        CREATE TABLE DATA_TeminKalem (
          id INTEGER PRIMARY KEY, temin_dosya_id INTEGER, sira_no INTEGER,
          tasinir_kodu TEXT, kalem_adi TEXT, aciklama TEXT, birim TEXT,
          kdv_orani REAL, miktar REAL
        );
        CREATE TABLE DATA_TeminFirma (
          id INTEGER PRIMARY KEY, temin_dosya_id INTEGER, firma_id INTEGER, unvan TEXT
        );
        CREATE TABLE DATA_TeminKalemTeklif (
          id INTEGER PRIMARY KEY, temin_dosya_id INTEGER, temin_kalem_id INTEGER,
          temin_firma_id INTEGER, birim_fiyat REAL
        );
        CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT);
        CREATE TABLE TANIM_Ayar (anahtar TEXT PRIMARY KEY, deger TEXT);
      `);

      const insert = (table: string, row: Record<string, any>) => {
        const cols = Object.keys(row);
        const vals = cols.map((c) => row[c]);
        db.prepare(
          `INSERT INTO ${table} (${cols.join(", ")}) VALUES (${
            cols.map(() => "?").join(", ")
          })`,
        ).run(...vals);
      };
      insert("TANIM_Kurum", KURUM_ROW);
      insert("TANIM_Birim", BIRIM_ROW);
      for (const p of PERSONEL_ROWS) insert("TANIM_Personel", p);
      insert("TANIM_Firma", {
        id: 5,
        unvan: "Alfa Teknoloji A.Ş.",
        adres: "Adres",
        sehir: "Konya",
        vergi_no: "123",
        telefon: "222",
        eposta: "f@b.c",
      });
      insert("TANIM_Komisyon", {
        id: 1,
        ad: "Piyasa Araştırma Komisyonu",
        tur: "1",
      });
      insert("TANIM_Kalem", {
        id: 1,
        kalem_adi: "Bilgisayar",
        tasinir_kodu: "TK001",
        ozelligi: "Core i7",
      });
      insert("DATA_TeminDosyasi", DOSYA_ROW);
      for (const k of KOMISYON_ROWS) insert("DATA_TeminKomisyon", k);
      insert("DATA_TeminKalem", {
        id: 1,
        temin_dosya_id: 42,
        sira_no: 1,
        tasinir_kodu: "TK001",
        kalem_adi: "Bilgisayar",
        aciklama: "",
        birim: "Adet",
        kdv_orani: 20,
        miktar: 10,
      });

      const runWithRealSqlite = async (mapping: any, templateId: string) => {
        const executed: string[] = [];
        const executor = async (sql: string, params: any[]): Promise<any[]> => {
          executed.push(sql.replace(/\s+/g, " ").trim());
          return db.prepare(sql).all(...params) as any[];
        };
        const result = await resolveTemplateData(
          mapping,
          42,
          executor,
          templateId,
        );
        return { result, executed };
      };

      const onay = await runWithRealSqlite(
        DogrudanTeminOnayBelgesiMapping,
        "dogrudan-temin-onay-belgesi",
      );
      expect(onay.executed.length).toBeLessThanOrEqual(10);
      expect(
        onay.executed.filter((s) =>
          /^\s*(UPDATE|INSERT|DELETE|REPLACE|CREATE|DROP|ALTER)\b/i.test(s)
        ),
      ).toEqual([]);
      expect(
        onay.executed.filter((s) =>
          /AS res_val FROM TANIM_Personel LIMIT 1/i.test(s)
        ),
      ).toEqual([]);
      expect(onay.result.kurumAdi).toBe("Güzelyurt Belediye Başkanlığı");
      expect(onay.result.evrakSayisi).toBe("96904102-934.01-2026/42");
      expect(onay.result.hazirlayanPersonelAdi).toBe("Ali CAN");
      expect(onay.result.onaylayanPersonelAdi).toBe("Baskan Adı Soyadı");
      expect(onay.result.solLogo).toBe("data:image/png;base64,SOL_LOGO_TEST");
      expect(onay.result.komisyon).toHaveLength(1);

      const sonAlim = await runWithRealSqlite(
        SonAlimFiyatCetveliMapping,
        "son-alim-fiyat-cetveli",
      );
      expect(sonAlim.executed.length).toBeLessThanOrEqual(10);
      expect(
        sonAlim.executed.filter((s) =>
          s === "SELECT * FROM TANIM_Personel LIMIT 1"
        ),
      ).toHaveLength(1);
      expect(
        sonAlim.executed.filter((s) =>
          /SELECT (ad_soyad|unvan|telefon|eposta) AS res_val FROM TANIM_Personel LIMIT 1/i
            .test(s)
        ),
      ).toEqual([]);
      expect(sonAlim.result.hazirlayanPersonelAdi).toBe("Ali CAN");
      expect(sonAlim.result.hazirlayanTelefon).toBe("111");
      expect(sonAlim.result.kurumEposta).toBe("test@example.com");
      expect(sonAlim.result.tarih).toBe("15.06.2026");
      expect(sonAlim.result.fiyatKalemleri).toHaveLength(1);
      expect(
        sonAlim.executed.filter((s) =>
          /FROM DATA_TeminDosyasi d\s+LEFT JOIN TANIM_Birim/i.test(s)
        ),
      ).toEqual([]);

      // Boş TANIM_Kurum: prefetch başarılı-ama-boş olduğunda tekil kolon ve
      // tekrar eden kurum fallback sorguları çalışmamalı; varsayılanlar korunmalı.
      db.exec("DELETE FROM TANIM_Kurum");
      const fiyat = await runWithRealSqlite(
        FiyatArastirmasiMapping,
        "fiyat-arastirma-mektubu",
      );
      expect(
        fiyat.executed.filter((s) => /AS res_val FROM TANIM_Kurum/i.test(s)),
      ).toEqual([]);
      expect(
        fiyat.executed.filter((s) =>
          /^SELECT \* FROM TANIM_Kurum LIMIT 1$/i.test(s)
        ),
      ).toHaveLength(1);
      expect(fiyat.executed.filter((s) => /FROM TANIM_Kurum/.test(s)))
        .toHaveLength(2);
      expect(fiyat.executed.length).toBeLessThanOrEqual(10);
      expect(fiyat.result.kurumAdres).toBe("");
      expect(fiyat.result.kurumTelefon).toBe("");
      expect(fiyat.result.kurumEposta).toBe("");
      expect(fiyat.result.kurumFaks).toBe("");
      expect(fiyat.result.kurumKep).toBe("");
      expect(fiyat.result.sunulacakMakamAdi).toBe(DOSYA_ROW.sunulacak_makam);
      expect(fiyat.result.evrakSayisi).toBe("96904102-934.01-2026/42");
    } finally {
      db.close();
    }
  });
});
