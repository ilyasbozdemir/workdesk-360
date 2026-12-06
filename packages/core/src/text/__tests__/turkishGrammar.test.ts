import { describe, expect, it } from "vitest";
import { getDativeSuffix, withDativeSuffix } from "../turkishGrammar";

describe("Turkish dative suffix (büyük/küçük ünlü uyumu)", () => {
  it("kalın ünlü ile biten ve ünsüzle sonlanan isimlere ’a ekler", () => {
    expect(getDativeSuffix("Durali Demircan")).toBe("’a");
    expect(getDativeSuffix("Yusuf")).toBe("’a");
    expect(getDativeSuffix("Hasan")).toBe("’a");
  });

  it("ince ünlü ile biten ve ünsüzle sonlanan isimlere ’e ekler", () => {
    expect(getDativeSuffix("Ahmet")).toBe("’e");
    expect(getDativeSuffix("Dr. Mehmet")).toBe("’e");
    expect(getDativeSuffix("Özgür")).toBe("’e");
    expect(getDativeSuffix("İlyas Bozdemir")).toBe("’e");
  });

  it("kalın/ince ünlü ile biten isimlere kaynaştırma ’ya / ’ye ekler", () => {
    expect(getDativeSuffix("Mustafa")).toBe("’ya");
    expect(getDativeSuffix("Ali")).toBe("’ye");
    expect(getDativeSuffix("Ayşe")).toBe("’ye");
    expect(withDativeSuffix("Ali")).toBe("Ali’ye");
  });
});
