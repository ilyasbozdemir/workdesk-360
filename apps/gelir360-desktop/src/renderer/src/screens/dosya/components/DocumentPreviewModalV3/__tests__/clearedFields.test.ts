import { describe, expect, it } from "vitest";
import {
  CLEARED_FIELDS_KEY,
  diffClearedFields,
  getClearedFields,
  withClearedFieldTracking,
} from "../hooks/helpers/clearedFields";

describe("clearedFields — kullanıcının bilinçli temizlediği alanların izlenmesi", () => {
  it("önceki durumda dolu olan alan boşaltılınca işaretlenir", () => {
    const next = withClearedFieldTracking(
      { konu: "Eski konu", yaklasikMaliyet: 12000 },
      { konu: "", yaklasikMaliyet: 12000 },
    );

    expect(next[CLEARED_FIELDS_KEY]).toEqual(["konu"]);
    expect(getClearedFields(next)).toEqual(["konu"]);
  });

  it("boşaltılan dizi, null ve undefined alanları işaretler", () => {
    const cleared = diffClearedFields(
      {
        ihtiyacKalemleri: [{ id: 1 }],
        harcamaYetkilisiUnvan: "Müdür",
        aciklama: "Metin",
      },
      {
        ihtiyacKalemleri: [],
        harcamaYetkilisiUnvan: undefined,
        aciklama: null,
      },
    );

    expect(cleared.sort()).toEqual(
      ["aciklama", "harcamaYetkilisiUnvan", "ihtiyacKalemleri"].sort(),
    );
  });

  it("önceden işaretlenen alan yeniden doldurulunca işaret kaldırılır", () => {
    const next = withClearedFieldTracking(
      {
        _clearedFields: ["konu", "yaklasikMaliyet"],
        konu: "",
        yaklasikMaliyet: undefined,
      },
      {
        _clearedFields: ["konu", "yaklasikMaliyet"],
        konu: "Yeni konu",
        yaklasikMaliyet: undefined,
      },
    );

    expect(next[CLEARED_FIELDS_KEY]).toEqual(["yaklasikMaliyet"]);
  });

  it("hiç temizlenmiş alan kalmadıysa _clearedFields alanı kaldırılır", () => {
    const next = withClearedFieldTracking(
      { _clearedFields: ["konu"], konu: "" },
      { _clearedFields: ["konu"], konu: "Dolduruldu" },
    );

    expect(CLEARED_FIELDS_KEY in next).toBe(false);
  });

  it("hiçbir alan değişmediyse önceki _clearedFields korunur", () => {
    const next = withClearedFieldTracking(
      { _clearedFields: ["unvan"], unvan: "", konu: "Sabit" },
      { _clearedFields: ["unvan"], unvan: "", konu: "Sabit" },
    );

    expect(next[CLEARED_FIELDS_KEY]).toEqual(["unvan"]);
  });

  it("boş/geçersiz _clearedFields değerlerini güvenli biçimde okur", () => {
    expect(getClearedFields(null)).toEqual([]);
    expect(getClearedFields({ _clearedFields: "konu" })).toEqual([]);
    expect(getClearedFields({ _clearedFields: ["", "  ", 5, "konu"] })).toEqual(["konu"]);
  });
});
