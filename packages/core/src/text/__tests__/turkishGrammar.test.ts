import { describe, expect, it } from "vitest";
import {
  getDativeSuffix,
  toLocativeSuffix,
  toPossessiveSuffix,
  withDativeSuffix,
} from "../turkishGrammar";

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

describe("toPossessiveSuffix & toLocativeSuffix", () => {
  it("toPossessiveSuffix tamlayan ekini doğru türetir ve fallback korur", () => {
    expect(toPossessiveSuffix("")).toBe("Kurumumuzun");
    expect(toPossessiveSuffix("", "İdarenin")).toBe("İdarenin");
    expect(toPossessiveSuffix("Müdürlüğü")).toBe("Müdürlüğünin");
    expect(toPossessiveSuffix("Başkanlığı")).toBe("Başkanlığınun");
    expect(toPossessiveSuffix("Belediyemiz")).toBe("Belediyemizin");
    expect(toPossessiveSuffix("Kurumumuz")).toBe("Kurumumuzın");
    expect(toPossessiveSuffix("İdaresi")).toBe("İdaresinin");
    expect(toPossessiveSuffix("Destek Hizmetleri")).toBe("Destek Hizmetlerinin");
  });

  it("toLocativeSuffix bulunma hal ekini doğru türetir ve fallback korur", () => {
    expect(toLocativeSuffix("")).toBe("İdaremizde");
    expect(toLocativeSuffix("[]")).toBe("İdaremizde");
    expect(toLocativeSuffix("Müdürlüğümüz")).toBe("Müdürlüğümüzde");
    expect(toLocativeSuffix("Bakanlığımız")).toBe("Bakanlığımızda");
    expect(toLocativeSuffix("Fen İşleri Müdürlüğü")).toBe("Fen İşleri Müdürlüğünde");
    expect(toLocativeSuffix("İdaresinde")).toBe("İdaresinde");
    expect(toLocativeSuffix("Park")).toBe("Parkta");
    expect(toLocativeSuffix("Ofis")).toBe("Ofiste");
  });
});
