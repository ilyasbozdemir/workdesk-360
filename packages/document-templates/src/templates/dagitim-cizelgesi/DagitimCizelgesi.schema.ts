import { z } from "zod";

export const DagitimCizelgesiSatirSchema = z.object({
  siraNo: z.number(),
  firmaAdi: z.string().optional(),
  piyasaArastirmaImzaKase: z.string().optional(),
  evrakVerilisTarihi: z.string().optional(),
  evrakAlinisTarihi: z.string().optional(),
  teklifMektubuImzaKase: z.string().optional(),
});

export const DagitimCizelgesiSchema = z.object({
  idareAdi: z.string().optional(),
  dogrudanTeminNo: z.string().optional(),
  isinAdi: z.string().optional(),
  dosyaKonusu: z.string().optional(),
  isAdi: z.string().optional(),
  konu: z.string().optional(),
  dosyaNo: z.string().optional(),
  teminNo: z.string().optional(),
  alimTuru: z.string().optional(),
  alimTuruEtiketi: z.string().optional(),
  kalemSayisi: z.union([z.number(), z.string()]).optional(),
  satirSayisi: z.number().optional(),
  teslimBeyanMetni: z.string().optional(),
  satirlar: z.array(DagitimCizelgesiSatirSchema).optional(),
  firmalar: z.array(z.record(z.any())).optional(),
  ihtiyacKalemleri: z.array(z.record(z.any())).optional(),
  standartFormKodu: z.string().optional(),
  standartFormAdi: z.string().optional(),
});

export type DagitimCizelgesiSatirType = z.infer<
  typeof DagitimCizelgesiSatirSchema
>;
export type DagitimCizelgesiType = z.infer<typeof DagitimCizelgesiSchema>;
