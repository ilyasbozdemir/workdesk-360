/**
 * Havuzdaki firma kaydı (`TANIM_Firma`)
 */
export interface PoolFirmRecord {
    id: number;
    firma_kodu?: string | null;
    unvan: string;
    vergi_no?: string | null;
    vergi_dairesi?: string | null;
    ilgili_adi?: string | null;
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
    unvan: string;
    vergi_no?: string | null;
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
    davet_edildi_mi?: number | null;
    teklif_durumu?: string | null;
    teklif_toplami?: number | null;
    para_birimi?: string | null;
    yasaklilik_durumu?: string | null;
    yasaklilik_belgesi?: string | null;
    kazandi_mi?: number | null;
    kazanan_mi?: number | null;
    aktif_mi?: number | null;
    /** Bu firmanın bu dosyadaki kayıtlı teklif satırı sayısı */
    offer_count?: number;
}

export interface CreatePoolFirmInput {
    unvan: string;
    vergi_no?: string;
    vergi_dairesi?: string;
    ilgili_adi?: string;
    telefon?: string;
    email?: string;
    adres?: string;
    sehir?: string;
}

export interface UpdateDossierFirmInput {
    unvan?: string;
    vergi_no?: string | null;
    ilgili_kisi?: string | null;
    telefon?: string | null;
    email?: string | null;
    teklif_durumu?: string | null;
    yasaklilik_durumu?: string | null;
    /** `null` gönderilirse yasaklılık belgesi temizlenir */
    yasaklilik_belgesi?: string | null;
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
