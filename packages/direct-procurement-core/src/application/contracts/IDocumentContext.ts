import type { ProcurementFileDto } from "../dto/procurement-file/ProcurementFileDto";

export interface DossierContextInstitution {
    kurumAdi: string;
    mudurluk: string;
    il: string;
    ilce: string;
    detsisNo: string;
    solLogo: string | null;
    sagLogo: string | null;
    vergiNo: string;
    adres: string;
    telefon: string;
    eposta: string;
}

export interface DossierContextUnit {
    id: number | null;
    ad: string;
    antetEkSatir: string;
    harcamaKodu: string;
    muhasebeKodu: string;
    detsisKodu: string;
    sunumMakami: string;
}

export interface DossierContextBid {
    teminKalemId: number;
    teminFirmaId: number;
    firmaAdi: string;
    birimFiyat: number;
    kdvTutari: number;
}

export interface DossierContextItem {
    id: number;
    siraNo: number;
    malzemeAdi: string;
    ozelligi: string;
    birimi: string;
    miktar: number;
    kdvOrani: number;
    tipi: string;
    tasinirKodu: string;
    okasKodu: string;
    firmaTeklifleri: Array<{
        firmaId: number;
        temin_firma_id: number;
        firmaAdi: string;
        birimFiyat: number;
    }>;
    enDusukFiyat: number | null;
    ortalamaFiyat: number | null;
    enUygunFirmaAdi: string;
}

export interface DossierContextFirm {
    id: number;
    teminFirmaId: number;
    firmaId: number;
    unvan: string;
    vergiNo: string;
    adres: string;
    yetkili: string;
    telefon: string;
    eposta: string;
    teklifDurumu: string;
    teklifToplami: number;
    teklifToplamiKurus: number;
    kazandiMi: boolean;
}

export interface DossierContextCommissionMember {
    id: number;
    personelId: number | null;
    adSoyad: string;
    unvan: string;
    gorevi: string;
    komisyonTuru: string;
    sira: number;
}

export interface DossierContextPersonnel {
    id: number;
    adSoyad: string;
    unvan: string;
    gorev: string;
    birim: string;
    birimId: number | null;
    telefon: string;
    eposta: string;
}

export interface DossierContextPricingSummary {
    yaklasikMaliyet: number;
    yaklasikMaliyetKurus: number;
    enUygunTeklifToplami: number | null;
    enUygunTeklifKurus: number | null;
    kazananFirmaId: number | null;
    kazananFirmaAdi: string | null;
    kazananFirmaVergiNo: string | null;
    teklifVerenFirmaSayisi: number;
}

export interface DossierContextFinancial {
    butceYili: number;
    butceTipi: string;
    odenekTutari: number;
    butceTertibi: string;
    maddeNo: string;
}

export interface DossierContextDocumentMeta {
    dosyaNo: string;
    evrakSayisi: string;
    dosyaTarihi: string;
    onayTarihi: string;
    sunulacakMakam: string;
    alimTuru: string;
}

/**
 * Tekil, dosya bazlı izole merkezi belge veri bağlamı (DocumentContext).
 * Tüm şablon önizleme ve PDF üretim yolları bu kanonik sözleşmeden beslenir.
 */
export interface DossierDocumentContext {
    dossierId: number;
    generatedAt: string;
    file: ProcurementFileDto;
    rawDossier: Record<string, unknown>;
    institution: DossierContextInstitution;
    unit: DossierContextUnit | null;
    items: DossierContextItem[];
    firms: DossierContextFirm[];
    bids: DossierContextBid[];
    commissions: {
        all: DossierContextCommissionMember[];
        fiyatArastirma: DossierContextCommissionMember[];
        muayeneKabul: DossierContextCommissionMember[];
        yaklasikMaliyet: DossierContextCommissionMember[];
    };
    personnel: DossierContextPersonnel[];
    pricing: DossierContextPricingSummary;
    financial: DossierContextFinancial;
    documentMeta: DossierContextDocumentMeta;
    /** DocumentEngine ve template şemaları için doğrudan projekte edilebilir temel ViewModel verisi */
    templateBaseData: Record<string, unknown>;
}
