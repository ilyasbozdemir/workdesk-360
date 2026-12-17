import { z } from "zod";

export const BirimFiyatTeklifCetveliSchema = z.object({
  idareAdi: z.string().optional(),
  isinAdi: z.string().optional(),

  // KİK & Standart Form Bilgileri (İsteğe Bağlı)
  kikKodu: z.string().optional(),
  kikAdi: z.string().optional(),
  standartFormKodu: z.string().optional(),
  standartFormAdi: z.string().optional(),
  hitap: z.string().optional(),
  teklifSahibi: z.string().optional(),
  uyrugu: z.string().optional(),
  tcKimlikNo: z.string().optional(),
  ortaklarinTcNo: z.string().optional(),
  vergiNo: z.string().optional(),
  tebligatAdresi: z.string().optional(),
  telefonFaks: z.string().optional(),
  eposta: z.string().optional(),
  aciklama: z.string().optional(),
  dosyaTarihi: z.string().optional(),
  sonTeklifVermeTarihi: z.string().optional(),
  sonTeklifVermeSaati: z.string().optional(),
  ihtiyacKalemleri: z.array(z.object({
    siraNo: z.number(),
    malzemeAdi: z.string(),
    ozelligi: z.string().optional(),
    birimi: z.string().optional(),
    miktar: z.number(),
    birimFiyat: z.number().optional(),
    tutar: z.number().optional(),
  })).optional(),
});

export type BirimFiyatTeklifCetveliType = z.infer<
  typeof BirimFiyatTeklifCetveliSchema
>;

/** Geriye dönük uyumluluk için eski dışa aktarma adları korunur. */
export const BirimFiyatTeklifMektubuSchema = BirimFiyatTeklifCetveliSchema;
export type BirimFiyatTeklifMektubuType = BirimFiyatTeklifCetveliType;
