import { describe, expect, it } from "vitest";
import { getVisibleV2Tabs } from "../v2/index.constants";

describe("DosyaDetay V2 tab visibility by alım türü", () => {
  it("shows Taşınır & Ambar tab for Mal alımı", () => {
    const ids = getVisibleV2Tabs("Mal").map((t) => t.id);
    expect(ids).toContain("tasinir");
  });

  it("hides Taşınır & Ambar tab for Hizmet alımı", () => {
    const ids = getVisibleV2Tabs("Hizmet").map((t) => t.id);
    expect(ids).not.toContain("tasinir");
  });

  it("hides Taşınır & Ambar tab for Yapım işi", () => {
    const ids = getVisibleV2Tabs("Yapım").map((t) => t.id);
    expect(ids).not.toContain("tasinir");
  });
});
