import { TemplateComponentType } from "@temin360/document-templates";
import * as Templates from "@temin360/document-templates";

export const V2_TEMPLATES_MAP: Record<string, TemplateComponentType> = {
  IhtiyacListesi: Templates.IhtiyacListesi as TemplateComponentType,
  IhtiyacTalepFormu: Templates.IhtiyacTalepFormu as TemplateComponentType,
  TasinirKayitYetkilisiGorusu: Templates
    .TasinirKayitYetkilisiGorusu as TemplateComponentType,
  TeknikSartname: Templates.TeknikSartname as TemplateComponentType,
  LuzumMuzekkeresi: Templates.LuzumMuzekkeresi as TemplateComponentType,
  LuzumMuzekkeresiOnayEki: Templates
    .LuzumMuzekkeresiOnayEki as TemplateComponentType,
  LuzumMuzekkeresiTeslimTesellum: Templates
    .LuzumMuzekkeresiTeslimTesellum as TemplateComponentType,
  HarcamaTalimati: Templates.HarcamaTalimati as TemplateComponentType,
  KomisyonGorevlendirmeOnayi: Templates
    .KomisyonGorevlendirmeOnayi as TemplateComponentType,
  KomisyonGorevlendirmeOnayiEki: Templates
    .KomisyonGorevlendirmeOnayiEki as TemplateComponentType,
  HarcamaPusulasi: Templates.HarcamaPusulasi as TemplateComponentType,
  FiyatArastirmaMektubu: Templates
    .FiyatArastirmaMektubu as TemplateComponentType,
  BirimFiyatTeklifMektubu: Templates
    .BirimFiyatTeklifMektubu as TemplateComponentType,
  BirimFiyatCetveli: Templates
    .BirimFiyatCetveli as TemplateComponentType,
  ArastirmaMektubu: Templates.ArastirmaMektubu as TemplateComponentType,
  PiyasaFiyatArastirmaTutanagi: Templates
    .PiyasaFiyatArastirmaTutanagi as TemplateComponentType,
  PiyasaFiyatArastirmaGorevlendirmesi: Templates
    .PiyasaFiyatArastirmaGorevlendirmesi as TemplateComponentType,
  YaklasikMaliyetCetveli: Templates
    .YaklasikMaliyetCetveli as TemplateComponentType,
  KabulEdilenTeklif: Templates.KabulEdilenTeklif as TemplateComponentType,
  DogrudanTeminOnayBelgesi: Templates
    .DogrudanTeminOnayBelgesi as TemplateComponentType,
  DogrudanTeminSozlesmesi: Templates
    .DogrudanTeminSozlesmesi as TemplateComponentType,
  ButceSorgusu: Templates.ButceSorgusu as TemplateComponentType,
  OdenekVeLimitDurumu: Templates.OdenekVeLimitDurumu as TemplateComponentType,
  SozlesmeyeDavet: Templates.SozlesmeyeDavet as TemplateComponentType,
  MuayeneKabulKomisyonu: Templates
    .MuayeneKabulKomisyonu as TemplateComponentType,
  MuayeneKabulTutanagi: Templates.MuayeneKabulTutanagi as TemplateComponentType,
  HizmetIsleriKabulTutanagi: Templates
    .MuayeneKabulKomisyonu as TemplateComponentType,
  HizmetIsleriKabulTeklifBelgesi: Templates
    .MuayeneKabulKomisyonu as TemplateComponentType,
  Kik048YapimGeciciKabulTeklif: Templates
    .Kik048YapimGeciciKabulTeklif as TemplateComponentType,
  Kik049YapimGeciciKabulTutanagi: Templates
    .Kik049YapimGeciciKabulTutanagi as TemplateComponentType,
  Kik050YapimKesinKabulTeklif: Templates
    .Kik050YapimKesinKabulTeklif as TemplateComponentType,
  Kik051YapimKesinKabulTutanagi: Templates
    .Kik051YapimKesinKabulTutanagi as TemplateComponentType,
  OdemeYazisi: Templates.OdemeYazisi as TemplateComponentType,
  OdemeEmriBelgesi: Templates.MuayeneKabulKomisyonu as TemplateComponentType,
  DogrudanTeminSonucOnayBelgesi: Templates
    .DogrudanTeminOnayBelgesi as TemplateComponentType,
  TasinirIslemFisi: Templates.MuayeneKabulKomisyonu as TemplateComponentType,
  HakedisRaporu: Templates.MuayeneKabulKomisyonu as TemplateComponentType,
  SonAlimFiyatCetveli: Templates.SonAlimFiyatCetveli as TemplateComponentType,
  DogrudanTeminDosyasi: (Templates as any).DogrudanTeminDosyasi as TemplateComponentType,
};
