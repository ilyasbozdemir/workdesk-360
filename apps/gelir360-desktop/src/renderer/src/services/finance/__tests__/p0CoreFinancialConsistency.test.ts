import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  checkTenPercentLimit,
  getMd22dLimit,
  Money,
} from "@temin360/direct-procurement-core";
import {
  calculateKikKotaFromData,
  getCurrentKikMd22dLimit,
  loadRealBkmybsData,
} from "../maliYonetimDataService";
import { denetleButceYuzdeOnSiniri } from "../../../utils/ihale/yapimVePersonelUtils";
import {
  calculateInvoiceFinancials,
  calculateKdvExclusiveInvoiceFinancials,
} from "../../../screens/mali-yonetim/utils/invoiceFinancials";
import { calculateDogrudanTeminInvoiceFinancials } from "../../dossier/dossierPriceSyncService";
import { syncDossierCommissionSnapshots } from "../../commission/syncCommissionSnapshots";

describe("P0 Core Finansal Tutarlılık ve Snapshot Kilit Koruması", () => {
  it("calculateKikKotaFromData core getMd22dLimit (2025/1 ve 2026/1) ve muhafazakar %10 tavanını kullanır", () => {
    const tertipler = [{ baslangicOdenegi: 1000000.09 } as any];
    const dosyalar = [{
      yaklasik_maliyet: 50000,
      status: "devam_ediyor",
      birim: "Fen İşleri",
    }];

    const kota2025 = calculateKikKotaFromData(
      tertipler,
      dosyalar,
      "buyuksehir",
      "2025-06-15",
    );
    expect(kota2025.esikDeger).toBe(
      Number(getMd22dLimit("2025-06-15", "buyuksehir").kurus) / 100,
    );
    expect(kota2025.esikDeger).toBe(800366);

    const kota2026Diger = calculateKikKotaFromData(
      tertipler,
      dosyalar,
      "diger",
      "2026-03-01",
    );
    expect(kota2026Diger.esikDeger).toBe(
      Number(getMd22dLimit("2026-03-01", "diger").kurus) / 100,
    );
    expect(kota2026Diger.esikDeger).toBe(340391);

    // %10 tavanı core'un aşağı yuvarlama (floor) kuralıyla eşleşmeli: 1000000.09 / 10 = 100000.00 (kuruş altı aşağı)
    const expectedCore = checkTenPercentLimit({
      kategori: "mal",
      odenek: Money.fromTL("1000000.09"),
      mevcutHarcama: Money.fromTL("50000.00"),
      yeniAlim: Money.ZERO,
    });
    expect(kota2025.yuzde10TavanTutari).toBe(
      Number(expectedCore.azamiTutar.kurus) / 100,
    );
    expect(kota2025.kalanKotaTutari).toBe(
      Number(expectedCore.kalanKapasite.kurus) / 100,
    );
  });

  it("denetleButceYuzdeOnSiniri core checkTenPercentLimit ile birebir aynı sonucu verir", () => {
    const res = denetleButceYuzdeOnSiniri({
      yillikToplamOdenek: 1000000,
      oncekiHarcananToplam22d: 85000,
      buAlimTutari: 20000,
    });
    expect(res.yuzdeOnTavanTutari).toBe(100000);
    expect(res.yeniToplamHarcama).toBe(105000);
    expect(res.limitAsildiMi).toBe(true);
    expect(res.uyariSeviyesi).toBe("ASILDI");
  });

  it("calculateInvoiceFinancials, calculateKdvExclusiveInvoiceFinancials ve calculateDogrudanTeminInvoiceFinancials core Money ile tutarlıdır ve NaN/Infinity/küsuratlı KDV girdilerinde güvenlidir", () => {
    const res = calculateInvoiceFinancials(
      12000,
      20,
      "5/10",
      false,
      true,
      false,
    );
    expect(res.matrah).toBe(10000);
    expect(res.kdvTutari).toBe(2000);
    expect(res.tevkifatTutari).toBe(1000);
    expect(res.odemeDamgaVergisi).toBe(94.8);
    expect(res.kararPulu).toBe(0);
    expect(res.toplamKesinti).toBe(1094.8);
    expect(res.netOdenecek).toBe(10905.2);

    // dossierPriceSyncService delegasyonu birebir aynı sonucu vermeli
    const delegated = calculateDogrudanTeminInvoiceFinancials(
      12000,
      20,
      "5/10",
      false,
      true,
    );
    expect(delegated.matrah).toBe(res.matrah);
    expect(delegated.kdvTutari).toBe(res.kdvTutari);
    expect(delegated.tevkifatTutari).toBe(res.tevkifatTutari);
    expect(delegated.damgaVergisi).toBe(res.damgaVergisi);
    expect(delegated.netOdenecek).toBe(res.netOdenecek);

    // Küsuratlı KDV (%1.5): 1015 TL / 1.015 = 1000 TL matrah, 15 TL KDV (yuvarlama ile %2'ye bozulmamalı!)
    const fracKdv = calculateInvoiceFinancials(
      1015,
      1.5,
      "Yok",
      false,
      true,
      false,
    );
    expect(fracKdv.matrah).toBe(1000);
    expect(fracKdv.kdvTutari).toBe(15);

    // KDV hariç hesaplama (MaliIslemlereAktarModal) — 7/10 ve 9/10 tevkifat desteği
    const kdvEx7 = calculateKdvExclusiveInvoiceFinancials(
      10000,
      20,
      "7/10",
      false,
      true,
    );
    expect(kdvEx7.kdvTutari).toBe(2000);
    expect(kdvEx7.tevkifatTutari).toBe(1400);
    expect(kdvEx7.damgaVergisi).toBe(94.8);
    expect(kdvEx7.netOdenecek).toBe(10505.2);

    // Geçerli sıfır ve küsuratlı değerler core Money ile kuruşu kuruşuna korunmalı
    const zeroInv = calculateInvoiceFinancials(0, 20);
    expect(zeroInv.matrah).toBe(0);
    expect(zeroInv.netOdenecek).toBe(0);

    const fracAmount = calculateInvoiceFinancials(
      1234.56,
      20,
      "Yok",
      false,
      true,
      false,
    );
    const coreBrut = Money.fromTL("1234.56");
    const coreMatrah = coreBrut.mulRate(10000, 12000, "yariYukari");
    const coreKdv = coreBrut.minus(coreMatrah);
    const coreDamga = coreMatrah.mulRate(948, 100000, "yariYukari");
    expect(fracAmount.matrah).toBe(Number(coreMatrah.kurus) / 100);
    expect(fracAmount.kdvTutari).toBe(Number(coreKdv.kurus) / 100);
    expect(fracAmount.damgaVergisi).toBe(Number(coreDamga.kurus) / 100);
    expect(fracAmount.netOdenecek).toBe(
      Number(coreBrut.minus(coreDamga).kurus) / 100,
    );

    // NaN / Infinity / negatif değerler sessizce sıfırlanmamalı; açık RangeError fırlatmalı
    for (const badVal of [NaN, Infinity, -Infinity, -500]) {
      expect(() => calculateInvoiceFinancials(badVal, 20)).toThrow(RangeError);
      expect(() => calculateKdvExclusiveInvoiceFinancials(badVal, 20)).toThrow(
        RangeError,
      );
      expect(() => calculateDogrudanTeminInvoiceFinancials(badVal, 20)).toThrow(
        RangeError,
      );
      expect(() =>
        denetleButceYuzdeOnSiniri({
          yillikToplamOdenek: badVal,
          oncekiHarcananToplam22d: 0,
          buAlimTutari: 0,
        })
      ).toThrow(RangeError);
      expect(() =>
        calculateKikKotaFromData(
          [{ baslangicOdenegi: badVal } as any],
          [],
          "buyuksehir",
        )
      ).toThrow(RangeError);
    }

    // Geçersiz KDV oranları (NaN / Infinity / negatif / >100) sessizce %0 yapılmamalı; RangeError fırlatmalı
    for (const badKdv of [NaN, Infinity, -5, 105]) {
      expect(() =>
        calculateInvoiceFinancials(1000, badKdv, "Yok", false, false)
      ).toThrow(RangeError);
      expect(() =>
        calculateKdvExclusiveInvoiceFinancials(
          1000,
          badKdv,
          "Yok",
          false,
          false,
        )
      ).toThrow(RangeError);
    }
  });

  it("2025/1 ve 2026/1 KİK limit senaryoları (büyükşehir + diğer) core getMd22dLimit ile birebir eşleşir", () => {
    expect(getCurrentKikMd22dLimit("buyuksehir", "2025-05-01")).toBe(
      Number(getMd22dLimit("2025-05-01", "buyuksehir").kurus) / 100,
    );
    expect(getCurrentKikMd22dLimit("diger", "2025-05-01")).toBe(
      Number(getMd22dLimit("2025-05-01", "diger").kurus) / 100,
    );
    expect(getCurrentKikMd22dLimit("buyuksehir", "2026-06-01")).toBe(
      Number(getMd22dLimit("2026-06-01", "buyuksehir").kurus) / 100,
    );
    expect(getCurrentKikMd22dLimit("diger", "2026-06-01")).toBe(
      Number(getMd22dLimit("2026-06-01", "diger").kurus) / 100,
    );
    // Eski hatalı sabitler asla dönmemeli
    expect(getCurrentKikMd22dLimit("buyuksehir", "2026-06-01")).not.toBe(
      864500,
    );
    expect(getCurrentKikMd22dLimit("diger", "2026-06-01")).not.toBe(288100);
  });

  it("loadRealBkmybsData canlı KİK limitini core üzerinden hesaplar (eski 864500 sabitini kullanmaz)", async () => {
    const prevElectron = (globalThis as any).window?.electron;
    (globalThis as any).window = (globalThis as any).window || {};
    (globalThis as any).window.electron = {
      ipcRenderer: {
        invoke: vi.fn(async (channel: string) => {
          if (channel === "procurement:mali-yonetim:load-overview") {
            return {
              success: true,
              data: {
                dosyalar: [
                  {
                    id: 1,
                    temin_no: "2026/1",
                    konu: "Test Mal Alımı",
                    yaklasik_maliyet: 120000,
                    net_odenen: 0,
                    odenek_kalemi: "03.2.1.01",
                    birim: "Destek Hizmetleri",
                    status: "devam_ediyor",
                    durum_asama_id: 2,
                    tur: "mal",
                    butce_yili: 2026,
                    tarih: "2026-04-01",
                  },
                ],
                snapshots: [],
                tanimOdenekler: [],
                kazananFirmalar: [],
              },
            };
          }
          return { success: true, data: [] };
        }),
      },
    };

    try {
      const dataset = await loadRealBkmybsData();
      expect(dataset).not.toBeNull();
      expect(dataset!.kikKota.esikDeger).toBe(
        getCurrentKikMd22dLimit("buyuksehir"),
      );
      expect(dataset!.kikKota.esikDeger).not.toBe(864500);
    } finally {
      (globalThis as any).window.electron = prevElectron;
    }
  });

  describe("syncDossierCommissionSnapshots kilitli snapshot koruması", () => {
    const originalElectron = (globalThis as any).window?.electron;

    beforeEach(() => {
      (globalThis as any).window = (globalThis as any).window || {};
    });

    afterEach(() => {
      if ((globalThis as any).window) {
        (globalThis as any).window.electron = originalElectron;
      }
    });

    it("kilitli snapshot (snapshot.locked: true) kayıtlarını güncellemez, kilitsiz snapshotları merkezi servis üzerinden günceller", async () => {
      const patches: Array<
        {
          documentId: string;
          patch: Record<string, any>;
          expectedVersion?: number;
          revisionReason?: string;
        }
      > = [];
      const invoke = vi.fn(async (channel: string, payloadOrSql: any) => {
        if (
          channel === "db:query" && typeof payloadOrSql === "string" &&
          payloadOrSql.includes("FROM DATA_TeminKomisyon")
        ) {
          return {
            success: true,
            data: [
              {
                ad_soyad: "Baskan Adı Soyadı",
                unvan: "Yeni Harcama Yetkilisi Unvanı",
                gorev: "Harcama Yetkilisi",
                komisyon_turu: "Yaklaşık Maliyet",
              },
            ],
          };
        }
        if (channel === "procurement:doc-instance:list") {
          return {
            success: true,
            data: [
              {
                documentId: "doc-locked-101",
                version: 3,
                isLocked: true,
                data: {
                  snapshot: { locked: true },
                  harcamaYetkilisiAdi: "Eski Yetkili",
                  harcamaYetkilisiUnvan: "Tarihsel Unvan",
                },
              },
              {
                documentId: "doc-unlocked-102",
                version: 2,
                isLocked: false,
                data: {
                  snapshot: { locked: false },
                  harcamaYetkilisiAdi: "Eski Yetkili",
                  harcamaYetkilisiUnvan: "Eski Unvan",
                },
              },
            ],
          };
        }
        if (channel === "procurement:doc-instance:patch") {
          patches.push(payloadOrSql);
          return {
            success: true,
            data: { documentId: payloadOrSql.documentId, version: 3 },
          };
        }
        return { success: true, data: [] };
      });
      (globalThis as any).window.electron = { ipcRenderer: { invoke } };

      await syncDossierCommissionSnapshots(42);

      // Yalnızca kilitsiz snapshot (doc-unlocked-102) merkezi patch kapısından güncellenmiş olmalı
      expect(patches).toHaveLength(1);
      expect(patches[0].documentId).toBe("doc-unlocked-102");
      expect(patches[0].expectedVersion).toBe(2);
      expect(patches[0].revisionReason).toBe("COMMISSION_SYNC");
      expect(patches[0].patch.harcamaYetkilisiAdi).toBe("Baskan Adı Soyadı");
      expect(patches[0].patch.harcamaYetkilisiUnvan).toBe(
        "Yeni Harcama Yetkilisi Unvanı",
      );
      expect(patches[0].patch.harcamaYetkilisiUnvani).toBe(
        "Yeni Harcama Yetkilisi Unvanı",
      );
    });
  });
});
