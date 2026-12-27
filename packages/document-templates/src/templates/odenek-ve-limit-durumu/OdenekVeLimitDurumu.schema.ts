import { z } from "zod";
import { BaseDocumentSchema } from "../../base.schema";

export const OdenekVeLimitDurumuSchema = BaseDocumentSchema.extend({
  konu: z.string().optional().describe("Belge Konusu"),
  muhasebeBirimAdi: z.string().optional().describe("Muhasebe Birimi Adı"),
  muhasebeBirimi: z.string().optional().describe("Muhasebe Birimi"),
  isAdi: z.string().optional().describe("İşin Adı"),
  alimTuru: z.string().optional().describe("Alım Türü (Mal / Hizmet / Yapım)"),
  butceYili: z.union([z.number(), z.string()]).optional().describe("Bütçe Yılı"),
  butceTertibi: z.union([z.string(), z.array(z.string())]).optional().describe("Bütçe Tertibi"),
  odenekTertibi: z.string().optional().describe("Ödenek Tertibi"),
  kullanilabilirOdenek: z
    .union([z.number(), z.string()])
    .optional()
    .describe("Kullanılabilir Ödenek (KDV dahil)"),
  yaklasikMaliyetKdvHaric: z
    .union([z.number(), z.string()])
    .optional()
    .describe("Yaklaşık Maliyet (KDV hariç)"),
  yaklasikMaliyetKdvDahil: z
    .union([z.number(), z.string()])
    .optional()
    .describe("Yaklaşık Maliyet (KDV dahil)"),
  kdvOrani: z.union([z.number(), z.string()]).optional().describe("KDV Oranı (%)"),
  odenekYeterliMi: z.string().optional().describe("Ödenek yeterli mi? (Evet / Hayır)"),
  idareTipi: z.enum(["buyuksehir", "diger"]).optional().describe("İdare tipi"),
  md22dLimit: z
    .union([z.number(), z.string()])
    .optional()
    .describe("Geçerli 22/d parasal limiti (KDV hariç)"),
  limitIcindeMi: z.string().optional().describe("Limit içinde mi? (Evet / Hayır)"),
  yillikOdenek: z
    .union([z.number(), z.string()])
    .optional()
    .describe("%10 hesabına esas yıllık ödenek"),
  azamiHarcama: z
    .union([z.number(), z.string()])
    .optional()
    .describe("Azami harcama (%10)"),
  oncekiHarcamaToplami: z
    .union([z.number(), z.string()])
    .optional()
    .describe("Önceki 22/d ve 21/f harcamaları toplamı (KDV hariç)"),
  oncekiDosyaSayisi: z
    .union([z.number(), z.string()])
    .optional()
    .describe("Önceki 22/d ve 21/f dosya sayısı"),
  sonucAciklamasi: z.string().optional().describe("Özet / Sonuç açıklaması"),
  muhasebeYetkilisiAdi: z.string().optional().describe("Muhasebe Yetkilisi Adı"),
  muhasebeYetkilisi: z.string().optional().describe("Muhasebe Yetkilisi"),
  muhasebeYetkilisiUnvan: z.string().optional().describe("Muhasebe Yetkilisi Unvanı"),
  gerceklestirmeGorevlisiAdi: z.string().optional().describe("Gerçekleştirme Görevlisi Adı"),
  gerceklestirmeGorevlisiUnvan: z.string().optional().describe("Gerçekleştirme Görevlisi Unvanı"),
  hazirlayanPersonelAdi: z.string().optional().describe("Hazırlayan Personel Adı"),
  hazirlayanPersonelUnvan: z.string().optional().describe("Hazırlayan Personel Unvanı"),
  harcamaYetkilisiAdi: z.string().optional().describe("Harcama Yetkilisi Adı"),
  harcamaYetkilisiUnvan: z.string().optional().describe("Harcama Yetkilisi Unvanı"),
  olurTarihi: z.string().optional().describe("OLUR Tarihi"),
});

export type OdenekVeLimitDurumuType = z.infer<typeof OdenekVeLimitDurumuSchema>;
