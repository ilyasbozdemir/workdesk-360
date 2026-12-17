import { z } from "zod";

export const BirimFiyatCetveliSchema = z.object({
  idareAdi: z.string().optional(),
  dogrudanTeminNo: z.string().optional(),
  isinAdi: z.string().optional(),
  dosyaKonusu: z.string().optional(),
  dosyaNo: z.string().optional(),
  teminNo: z.string().optional(),
  dosyaTarihi: z.string().optional(),
  sonTeklifVermeTarihi: z.string().optional(),
  sonTeklifVermeSaati: z.string().optional(),
  sonTeklifTarihi: z.string().optional(),
  taahhutMetni: z.string().optional(),
  aciklama: z.string().optional(),
  teklifSahibi: z.string().optional(),
  toplamTutar: z.union([z.string(), z.number()]).optional(),
  kikKodu: z.string().optional(),
  kikAdi: z.string().optional(),
  standartFormKodu: z.string().optional(),
  standartFormAdi: z.string().optional(),
  ihtiyacKalemleri: z
    .array(
      z.object({
        siraNo: z.number(),
        malzemeAdi: z.string(),
        ozelligi: z.string().optional(),
        birimi: z.string().optional(),
        miktar: z.number(),
        birimFiyat: z.number().optional(),
        tutar: z.number().optional(),
      }),
    )
    .optional(),
});

export type BirimFiyatCetveliType = z.infer<typeof BirimFiyatCetveliSchema>;
