/**
 * Havuzdaki firma kaydı (`TANIM_Firma`)
 */
export interface PoolFirmRecord {
    id: number;
    firma_kodu?: string | null;
    firma_tipi?: "GERCEK" | "TUZEL" | null;
    unvan: string;
    vergi_no?: string | null;
    tc_kimlik_no?: string | null;
    vergi_dairesi?: string | null;
    ilgili_adi?: string | null;
    birincil_kisi_id?: number | null;
    birincil_kisi_adi?: string | null;
    birincil_kisi_telefon?: string | null;
    birincil_kisi_email?: string | null;
    telefon?: string | null;
    email?: string | null;
    adres?: string | null;
    il?: string | null;
    ilce?: string | null;
    istigal_konusu?: string | null;
    kara_liste?: number | null;
    kara_liste_neden?: string | null;
    deneyim_skoru?: number | null;
    aktif_mi?: number | null;
}

/**
 * Bir doğrudan temin dosyasına bağlı istekli firma kaydı (`DATA_TeminFirma` + `TANIM_Firma` birleşimi).
 * Hem İstekli Firmalar ekranının hem de Piyasa Fiyat Araştırması ekranının alanlarını tek sözleşmede sunar.
 */
export interface DossierFirmRecord {
    /** `DATA_TeminFirma.id` (dosyaya bağlı firma satır kimliği; `DATA_TeminKalemTeklif.temin_firma_id` buna bağlanır) */
    id: number;
    /** `DATA_TeminFirma.id` ile aynı — geriye dönük uyumluluk için açık alan */
    temin_firma_id: number;
    temin_dosya_id: number;
    /** `TANIM_Firma.id` (havuz firma kimliği) */
    firma_id: number;
    /** `TANIM_FirmaKisi.id` (seçili ilgili kişi) */
    ilgili_kisi_id?: number | null;
    firma_tipi?: "GERCEK" | "TUZEL" | null;
    unvan: string;
    vergi_no?: string | null;
    tc_kimlik_no?: string | null;
    vergi_dairesi?: string | null;
    ilgili_kisi?: string | null;
    yetkili_ad_soyad?: string | null;
    telefon?: string | null;
    email?: string | null;
    eposta?: string | null;
    adres?: string | null;
    il?: string | null;
    kara_liste?: number | null;
    kara_liste_neden?: string | null;
    deneyim_skoru?: number | null;
    /** Tek kaynak durum */
    teklif_durumu?: string | null;
    /** Kuruş cinsinden teklif toplamı (INTEGER) */
    teklif_toplami_kurus?: number | null;
    /** TL karşılığı (hesaplanan) */
    teklif_toplami?: number | null;
    para_birimi?: string | null;
    kur?: number | null;
    teklif_toplami_try_kurus?: number | null;
    kdv_dahil_mi?: number | null;
    iskonto_orani?: number | null;
    davet_tarihi?: string | null;
    davet_yontemi?: string | null;
    cevap_tarihi?: string | null;
    teklif_tarihi?: string | null;
    teklif_gecerlilik_tarihi?: string | null;
    teklif_belgesi_yolu?: string | null;
    teslim_suresi?: string | null;
    teknik_uygunluk?: string | null;
    teknik_uygunluk_notu?: string | null;
    siralama?: number | null;
    kazanma_nedeni?: string | null;
    red_nedeni?: string | null;
    notlar?: string | null;
    yasaklilik_durumu?: string | null;
    yasaklilik_sorgu_tarihi?: string | null;
    yasaklilik_sorgulayan_id?: number | null;
    yasaklilik_kaynagi?: string | null;
    yasaklilik_belgesi?: string | null;
    yasaklilik_belge_gecerlilik?: string | null;
    /** `teklif_durumu` üzerinden türetilen geriye dönük uyumluluk bayrakları */
    davet_edildi_mi?: number | null;
    teklif_verdi_mi?: number | null;
    kazandi_mi?: number | null;
    kazanan_mi?: number | null;
    aktif_mi?: number | null;
    /** Bu firmanın bu dosyadaki kayıtlı teklif satırı sayısı */
    offer_count?: number;
}

export interface CreatePoolFirmInput {
    firma_tipi?: "GERCEK" | "TUZEL";
    unvan: string;
    vergi_no?: string;
    tc_kimlik_no?: string;
    vergi_dairesi?: string;
    ilgili_adi?: string;
    telefon?: string;
    email?: string;
    adres?: string;
    sehir?: string;
}

export interface UpdateDossierFirmInput {
    unvan?: string;
    ilgili_kisi_id?: number | null;
    ilgili_kisi?: string | null;
    telefon?: string | null;
    email?: string | null;
    teklif_durumu?: string | null;
    teklif_toplami_kurus?: number | null;
    teklif_toplami?: number | null;
    para_birimi?: string | null;
    kur?: number | null;
    teklif_toplami_try_kurus?: number | null;
    kdv_dahil_mi?: number | null;
    iskonto_orani?: number | null;
    davet_tarihi?: string | null;
    davet_yontemi?: string | null;
    cevap_tarihi?: string | null;
    teklif_tarihi?: string | null;
    teklif_gecerlilik_tarihi?: string | null;
    teklif_belgesi_yolu?: string | null;
    teslim_suresi?: string | null;
    teknik_uygunluk?: string | null;
    teknik_uygunluk_notu?: string | null;
    siralama?: number | null;
    kazanma_nedeni?: string | null;
    red_nedeni?: string | null;
    notlar?: string | null;
    yasaklilik_durumu?: string | null;
    yasaklilik_sorgu_tarihi?: string | null;
    yasaklilik_sorgulayan_id?: number | null;
    yasaklilik_kaynagi?: string | null;
    /** `null` gönderilirse yasaklılık belgesi temizlenir */
    yasaklilik_belgesi?: string | null;
    yasaklilik_belge_gecerlilik?: string | null;
}

export interface InviteFirmsResult {
    added: DossierFirmRecord[];
    skippedFirmaIds: number[];
    firms: DossierFirmRecord[];
}

export interface CreateAndInviteFirmResult {
    poolFirm: PoolFirmRecord;
    dossierFirm: DossierFirmRecord | null;
    createdPoolFirm: boolean;
    alreadyLinked: boolean;
    firms: DossierFirmRecord[];
}

export interface RemoveDossierFirmResult {
    removedTeminFirmaId: number;
    removedFirmaId: number | null;
    deletedOfferCount: number;
    winnerCleared: boolean;
    firms: DossierFirmRecord[];
}

/**
 * Dosya-Firma ilişkileri ve firma havuzu erişim sözleşmesi.
 */
export interface IDossierFirmRepository {
    listPoolFirms(): Promise<PoolFirmRecord[]>;
    listDossierFirms(dosyaId: number): Promise<DossierFirmRecord[]>;
    findDossierFirmById(dosyaId: number, teminFirmaId: number): Promise<DossierFirmRecord | null>;
    findPoolFirmById(firmaId: number): Promise<PoolFirmRecord | null>;
    findPoolFirmByTaxNoOrName(vergiNo?: string, unvan?: string): Promise<PoolFirmRecord | null>;
    createPoolFirm(input: CreatePoolFirmInput): Promise<PoolFirmRecord>;
    linkPoolFirmsToDossier(
        dosyaId: number,
        poolFirms: PoolFirmRecord[],
    ): Promise<DossierFirmRecord[]>;
    updateDossierFirm(
        dosyaId: number,
        teminFirmaId: number,
        patch: UpdateDossierFirmInput,
    ): Promise<DossierFirmRecord | null>;
    removeDossierFirm(
        dosyaId: number,
        teminFirmaId: number,
    ): Promise<{
        removedFirmaId: number | null;
        deletedOfferCount: number;
        winnerCleared: boolean;
    }>;
}
