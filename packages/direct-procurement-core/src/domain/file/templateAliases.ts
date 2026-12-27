/**
 * Doğrudan Temin Şablon Alias Haritası ve Kanonik Kimlik Çözümleyici — TEK KAYNAK
 *
 * Tüm paketler (`@temin360/document-templates`, `temin360-desktop` vb.)
 * şablon alias ve kanonik ID çözümlemesini buradan çeker.
 */

export const CANONICAL_TEMPLATE_ALIASES: Record<string, string> = {
  // Aşama 1 - Doğrudan Temin Onay Belgesi (22. Madde)
  '1-ihtiyac-tespiti-ve-baslangic-dogrudan-temin-onay-belgesi': 'dogrudan-temin-onay-belgesi',
  'dogrudan-temin-onay-belgesi': 'dogrudan-temin-onay-belgesi',
  'dogrudan-temin-onay': 'dogrudan-temin-onay-belgesi',
  'dt-onay': 'dogrudan-temin-onay-belgesi',
  'dt-onay-belgesi': 'dogrudan-temin-onay-belgesi',
  'onay-belgesi': 'dogrudan-temin-onay-belgesi',
  'onaybelgesi': 'dogrudan-temin-onay-belgesi',

  // İhale Onay Belgesi / Harcama Talimatı
  'harcama-talimati': 'harcama-talimati',
  'idare-onay-belgesi': 'harcama-talimati',
  'ihale-onay-belgesi': 'harcama-talimati',
  'ihale-onay': 'harcama-talimati',
  'harcama': 'harcama-talimati',
  'talimat': 'harcama-talimati',
  'harcama-onay-belgesi': 'harcama-talimati',

  // Bütçe Sorgusu
  'butce-sorgusu': 'butce-sorgusu',
  'butce-sorgu': 'butce-sorgusu',
  'butcesorgusu': 'butce-sorgusu',
  'odenek-uygunluk': 'butce-sorgusu',
  'butce-onay': 'butce-sorgusu',

  // Ödenek ve Limit Durumu (Bütçe Sorgusu sonrası Harcama Yetkilisi özeti)
  'odenek-ve-limit-durumu': 'odenek-ve-limit-durumu',
  'odenek-limit-durumu': 'odenek-ve-limit-durumu',
  'odenekvelimitdurumu': 'odenek-ve-limit-durumu',
  'yuzde10-takip': 'odenek-ve-limit-durumu',
  'limit-durumu': 'odenek-ve-limit-durumu',

  // Sonuç Onay Belgeleri -> Doğrudan Temin Onay Belgesi'ne yönlendirilir
  '3-siparis-ve-sozlesme-dogrudan-temin-onay-belgesi': 'dogrudan-temin-onay-belgesi',
  '3-siparis-ve-sozlesme-dogrudan-temin-sonuc-onay-belgesi': 'dogrudan-temin-onay-belgesi',
  'siparis-ve-sozlesme-dogrudan-temin-onay-belgesi': 'dogrudan-temin-onay-belgesi',
  'siparis-dogrudan-temin-onay-belgesi': 'dogrudan-temin-onay-belgesi',
  'dogrudan-temin-sonuc-onay-belgesi': 'dogrudan-temin-onay-belgesi',
  'sonuc-onay-belgesi': 'dogrudan-temin-onay-belgesi',
  'sonuconaybelgesi': 'dogrudan-temin-onay-belgesi',
  'sonuc-onay': 'dogrudan-temin-onay-belgesi',
  'sonuconay': 'dogrudan-temin-onay-belgesi',

  // İhtiyaç & Talep
  'ihtiyac': 'ihtiyac-listesi',
  'ihtiyac-listesi': 'ihtiyac-listesi',
  'ihtiyaclistesi': 'ihtiyac-listesi',
  'malzeme-hizmet-kalem-listesi': 'ihtiyac-listesi',
  'malzeme-listesi': 'ihtiyac-listesi',
  'liste': 'ihtiyac-listesi',
  'hazirlik-ve-ihtiyac': 'ihtiyac-listesi',
  'ihtiyac-talep-formu': 'ihtiyac-talep-formu',
  'ihtiyactalepformu': 'ihtiyac-talep-formu',
  'ihtiyac-talep': 'ihtiyac-talep-formu',
  'talep': 'ihtiyac-talep-formu',
  'talep-formu': 'ihtiyac-talep-formu',

  // Taşınır Kayıt Yetkilisi Görüşü
  'tasinir-kayit-yetkilisi-gorusu': 'tasinir-kayit-yetkilisi-gorusu',
  'tasinirkayityetkilisigorusu': 'tasinir-kayit-yetkilisi-gorusu',
  'tasinir-kayit-yetkilisi': 'tasinir-kayit-yetkilisi-gorusu',
  'tasinir-gorusu': 'tasinir-kayit-yetkilisi-gorusu',
  'tasinir-kayit': 'tasinir-kayit-yetkilisi-gorusu',
  'tasinir': 'tasinir-kayit-yetkilisi-gorusu',
  'ambar-gorusu': 'tasinir-kayit-yetkilisi-gorusu',

  // Teknik Şartname
  'teknik-sartname': 'teknik-sartname',
  'tekniksartname': 'teknik-sartname',
  'teknik-sartnamesi': 'teknik-sartname',
  'teknik-sartnameler': 'teknik-sartname',
  'sartname': 'teknik-sartname',
  'teknik': 'teknik-sartname',

  // Lüzum
  'luzum': 'luzum-muzekkeresi',
  'luzum-muzekkere': 'luzum-muzekkeresi',
  'luzum-muzekkeresi': 'luzum-muzekkeresi',
  'luzum-muzekkeresi-belgesi': 'luzum-muzekkeresi',
  'luzummuzekkeresi': 'luzum-muzekkeresi',
  'belge': 'luzum-muzekkeresi',
  'luzum-onay-eki': 'luzum-muzekkeresi-onay-eki',
  'onay-eki': 'luzum-muzekkeresi-onay-eki',
  'luzum-muzekkeresi-onay-eki': 'luzum-muzekkeresi-onay-eki',
  'luzummuzekkeresionayeki': 'luzum-muzekkeresi-onay-eki',
  'luzum-teslim-tesellum': 'luzum-muzekkeresi-teslim-tesellum',
  'luzum-muzekkeresi-teslim-tesellum': 'luzum-muzekkeresi-teslim-tesellum',
  'luzummuzekkeresiteslimtesellum': 'luzum-muzekkeresi-teslim-tesellum',
  'teslim-tesellum': 'luzum-muzekkeresi-teslim-tesellum',
  'teslim-tesellum-belgesi': 'luzum-muzekkeresi-teslim-tesellum',

  // Komisyon & Görevlendirme
  'komisyon-gorevlendirme': 'komisyon-gorevlendirme-onayi',
  'komisyon-gorevlendirme-onayi': 'komisyon-gorevlendirme-onayi',
  'komisyongorevlendirmeonayi': 'komisyon-gorevlendirme-onayi',
  'gorevlendirme-onayi': 'komisyon-gorevlendirme-onayi',
  'komisyon-atama': 'komisyon-gorevlendirme-onayi',
  'komisyon-onayi': 'komisyon-gorevlendirme-onayi',
  'komisyon-karari': 'komisyon-gorevlendirme-onayi',
  'ihale-komisyon-karari': 'ihale-komisyon-karari',
  'ihalekomisyonkarari': 'ihale-komisyon-karari',
  'ihale-karari': 'ihale-komisyon-karari',
  'yaklasik-maliyet-tespit-komisyonu': 'komisyon-gorevlendirme-onayi',
  'yaklasik-maliyet-komisyonu': 'komisyon-gorevlendirme-onayi',
  'yaklasikmaliyetkomisyonu': 'komisyon-gorevlendirme-onayi',
  'fiyat-arastirma': 'komisyon-gorevlendirme-onayi',
  'fiyat-arastirma-komisyonu': 'piyasa-fiyat-arastirma-gorevlendirmesi',
  'fiyatarastirmakomisyonu': 'piyasa-fiyat-arastirma-gorevlendirmesi',
  'komisyon-gorevlendirme-onayi-eki': 'komisyon-gorevlendirme-onayi-eki',
  'komisyongorevlendirmeonayieki': 'komisyon-gorevlendirme-onayi-eki',
  'komisyon-onay-eki': 'komisyon-gorevlendirme-onayi-eki',
  'gorevlendirme-onay-eki': 'komisyon-gorevlendirme-onayi-eki',
  'komisyon-atama-onay-eki': 'komisyon-gorevlendirme-onayi-eki',
  'komisyon-eki': 'komisyon-gorevlendirme-onayi-eki',

  // Teklif & Mektuplar
  'fiyat-arastirma-mektubu': 'fiyat-arastirma-mektubu',
  'fiyat-arastirma-ve-birim-fiyat-teklif-mektubu': 'fiyat-arastirma-mektubu',
  'fiyatarastirmamektubu': 'fiyat-arastirma-mektubu',
  'fiyat-arastirmasi': 'fiyat-arastirma-mektubu',
  'teklif-mektubu-dagitim-karma': 'fiyat-arastirma-mektubu',
  'dagitim-cizelgesi-karma': 'fiyat-arastirma-mektubu',
  'birim-fiyat-teklif-mektubu': 'birim-fiyat-teklif-mektubu',
  'birimfiyatteklifmektubu': 'birim-fiyat-teklif-mektubu',
  'birim-fiyat-teklif-cetveli': 'birim-fiyat-teklif-cetveli',
  'birimfiyatteklifcetveli': 'birim-fiyat-teklif-cetveli',
  'firmalar-teklif-cetveli': 'birim-fiyat-teklif-cetveli',
  'piyasa-fiyat-arastirmasi-sonuc-cetveli': 'birim-fiyat-teklif-cetveli',
  'teklif-cetveli': 'birim-fiyat-teklif-cetveli',
  'bos-teklif-cetveli': 'birim-fiyat-teklif-cetveli',
  'teklif-mektubu': 'birim-fiyat-teklif-mektubu',
  'teklifmektubu': 'birim-fiyat-teklif-mektubu',
  'teklif-isteme-mektubu': 'fiyat-arastirma-mektubu',
  'arastirma-mektubu': 'arastirma-mektubu',
  'arastirmamektubu': 'arastirma-mektubu',
  'teklif-mektubu-dagitim': 'dagitim-cizelgesi',
  'teklif-mektubu-dagitim-cizelgesi': 'dagitim-cizelgesi',
  'dagitim-cizelgesi': 'dagitim-cizelgesi',
  'yasaklilik-sorgulama-tutanagi': 'piyasa-fiyat-arastirma-gorevlendirmesi',
  'yasaklilik-sorgulama': 'piyasa-fiyat-arastirma-gorevlendirmesi',
  'yasaklilik': 'piyasa-fiyat-arastirma-gorevlendirmesi',
  'ekap-yasaklilik': 'piyasa-fiyat-arastirma-gorevlendirmesi',

  // Piyasa Fiyat Araştırma & Yaklaşık Maliyet
  'piyasa-fiyat-arastirma-tutanagi': 'piyasa-fiyat-arastirma-tutanagi',
  'piyasafiyatarastirmatutanagi': 'piyasa-fiyat-arastirma-tutanagi',
  'piyasa-fiyat-arastirmasi': 'piyasa-fiyat-arastirma-tutanagi',
  'piyasa-arastirma-tutanagi': 'piyasa-fiyat-arastirma-tutanagi',
  'fiyat-arastirma-tutanagi': 'piyasa-fiyat-arastirma-tutanagi',
  'fiyat-arastirmasi-tutanagi': 'piyasa-fiyat-arastirma-tutanagi',
  'tutanak': 'piyasa-fiyat-arastirma-tutanagi',
  'piyasa-fiyat-arastirma-gorevlendirmesi': 'piyasa-fiyat-arastirma-gorevlendirmesi',
  'piyasafiyatarastirmagorevlendirmesi': 'piyasa-fiyat-arastirma-gorevlendirmesi',
  'piyasa-fiyat-arastirma-gorevlendirme': 'piyasa-fiyat-arastirma-gorevlendirmesi',
  'piyasa-arastirma-gorevlendirmesi': 'piyasa-fiyat-arastirma-gorevlendirmesi',
  'piyasaarastirmagorevlendirmesi': 'piyasa-fiyat-arastirma-gorevlendirmesi',
  'piyasa-arastirma-gorevlendirme': 'piyasa-fiyat-arastirma-gorevlendirmesi',
  'piyasa_arastirma_gorevlendirmesi': 'piyasa-fiyat-arastirma-gorevlendirmesi',
  'piyasa-gorevlendirme': 'piyasa-fiyat-arastirma-gorevlendirmesi',
  'piyasa-gorevlendirmesi': 'piyasa-fiyat-arastirma-gorevlendirmesi',
  'arastirma-gorevlendirmesi': 'piyasa-fiyat-arastirma-gorevlendirmesi',
  'arastirma-gorevlendirme': 'piyasa-fiyat-arastirma-gorevlendirmesi',
  'gorevlendirme': 'piyasa-fiyat-arastirma-gorevlendirmesi',
  'yaklasik-maliyet-cetveli': 'yaklasik-maliyet-cetveli',
  'yaklasikmaliyetcetveli': 'yaklasik-maliyet-cetveli',
  'yaklasik-maliyet-hesap-cetveli': 'yaklasik-maliyet-cetveli',
  'yaklasik-maliyet': 'yaklasik-maliyet-cetveli',
  'yaklasik': 'yaklasik-maliyet-cetveli',
  'son-alim-fiyat-cetveli': 'son-alim-fiyat-cetveli',
  'son-alim': 'son-alim-fiyat-cetveli',
  'son-alim-fiyatlari': 'son-alim-fiyat-cetveli',
  'sonalimfiyatcetveli': 'son-alim-fiyat-cetveli',
  'sonalim': 'son-alim-fiyat-cetveli',
  'fiyat-cetveli': 'son-alim-fiyat-cetveli',
  'maliyet-cetveli': 'yaklasik-maliyet-cetveli',

  // Kabul Edilen Teklif, Sipariş Formu, Sözleşme
  'kabul-edilen-teklif': 'kabul-edilen-teklif',
  'kabuledilenteklif': 'kabul-edilen-teklif',
  'kabul-edilen-teklif-alternatif': 'kabul-edilen-teklif',
  'kabul-yazisi': 'kabul-edilen-teklif',
  'kabulyazisi': 'kabul-edilen-teklif',
  'siparis-formu': 'kabul-edilen-teklif',
  'siparisformu': 'kabul-edilen-teklif',
  'siparis-mektubu': 'kabul-edilen-teklif',
  'siparismektubu': 'kabul-edilen-teklif',
  'siparis': 'kabul-edilen-teklif',
  'dogrudan-temin-sozlesmesi': 'dogrudan-temin-sozlesmesi',
  'dogrudan-temin-sozlesmesi-alternatif': 'dogrudan-temin-sozlesmesi',
  'dogrudan-temin-sozlesmesi-uzun': 'dogrudan-temin-sozlesmesi',
  'sozlesme': 'dogrudan-temin-sozlesmesi',
  'sozlesmeye-davet': 'sozlesmeye-davet',
  'sozlesmedavet': 'sozlesmeye-davet',
  'davet-mektubu': 'sozlesmeye-davet',

  // Muayene, Kabul, Ödeme
  'harcama-pusulasi': 'harcama-pusulasi',
  'harcamapusulasi': 'harcama-pusulasi',
  'pusula': 'harcama-pusulasi',
  'muayene-kabul-komisyonu': 'muayene-kabul-komisyonu',
  'muayenekabulkomisyonu': 'muayene-kabul-komisyonu',
  'muayene-kabul-belgesi': 'muayene-kabul-komisyonu',
  'muayene-kabul-komisyonu-gorevlendirmesi': 'muayene-kabul-komisyonu',
  'muayenekabulkomisyonugorevlendirmesi': 'muayene-kabul-komisyonu',
  'muayene-kabul-komisyonu-gorevlendirme': 'muayene-kabul-komisyonu',
  'muayene-kabul-gorevlendirmesi': 'muayene-kabul-komisyonu',
  'muayene-gorevlendirmesi': 'muayene-kabul-komisyonu',
  'muayene-kabul-ve-tespit-komisyonu': 'muayene-kabul-komisyonu',
  'muayene-kabul-tutanagi': 'muayene-kabul-tutanagi',
  'muayenekabultutanagi': 'muayene-kabul-tutanagi',
  'muayene-kabul': 'muayene-kabul-tutanagi',
  'muayenekabul': 'muayene-kabul-tutanagi',
  'kabul-tutanagi': 'muayene-kabul-tutanagi',
  'hizmet-isleri-kabul-tutanagi': 'hizmet-isleri-kabul-tutanagi',
  'hizmetislerikabultutanagi': 'hizmet-isleri-kabul-tutanagi',
  'hizmet-kabul-tutanagi': 'hizmet-isleri-kabul-tutanagi',
  'hizmet-isleri-kabul-teklif-belgesi': 'hizmet-isleri-kabul-teklif-belgesi',
  'hizmetislerikabulteklifbelgesi': 'hizmet-isleri-kabul-teklif-belgesi',
  'hizmet-kabul-teklif': 'hizmet-isleri-kabul-teklif-belgesi',
  'odeme-emri-belgesi': 'odeme-emri-belgesi',
  'odemeemribelgesi': 'odeme-emri-belgesi',
  'odeme-emri': 'odeme-emri-belgesi',
  'odeme-yazisi': 'odeme-yazisi',
  'odemeyazisi': 'odeme-yazisi',
  'tasinir-islem-fisi': 'tasinir-islem-fisi',
  'tasinirislemfisi': 'tasinir-islem-fisi',
  'tif': 'tasinir-islem-fisi',
  'hakedis-raporu': 'hakedis-raporu',
  'hakedisraporu': 'hakedis-raporu',
  'hakedis': 'hakedis-raporu',

  // Yapım İşleri Kabul Belgeleri (KİK Standart Formları)
  'kik048-yapim-gecici-kabul-teklif': 'kik048-yapim-gecici-kabul-teklif',
  'kik048': 'kik048-yapim-gecici-kabul-teklif',
  'kik-048': 'kik048-yapim-gecici-kabul-teklif',
  'kik048-0-y': 'kik048-yapim-gecici-kabul-teklif',
  'standart-form-kik048-0-y': 'kik048-yapim-gecici-kabul-teklif',
  'tandart-form-kik048-0-y': 'kik048-yapim-gecici-kabul-teklif',
  'yapim-isleri-gecici-kabul-teklif-belgesi': 'kik048-yapim-gecici-kabul-teklif',
  'yapim-gecici-kabul-teklif-belgesi': 'kik048-yapim-gecici-kabul-teklif',
  'yapim-gecici-kabul-teklif': 'kik048-yapim-gecici-kabul-teklif',
  'gecici-kabul-teklif-belgesi': 'kik048-yapim-gecici-kabul-teklif',
  'gecici-kabul-teklif': 'kik048-yapim-gecici-kabul-teklif',

  'kik049-yapim-gecici-kabul-tutanagi': 'kik049-yapim-gecici-kabul-tutanagi',
  'kik049': 'kik049-yapim-gecici-kabul-tutanagi',
  'kik-049': 'kik049-yapim-gecici-kabul-tutanagi',
  'kik049-0-y': 'kik049-yapim-gecici-kabul-tutanagi',
  'standart-form-kik049-0-y': 'kik049-yapim-gecici-kabul-tutanagi',
  'tandart-form-kik049-0-y': 'kik049-yapim-gecici-kabul-tutanagi',
  'yapim-isleri-gecici-kabul-tutanagi': 'kik049-yapim-gecici-kabul-tutanagi',
  'yapim-gecici-kabul-tutanagi': 'kik049-yapim-gecici-kabul-tutanagi',
  'gecici-kabul-tutanagi': 'kik049-yapim-gecici-kabul-tutanagi',
  'gecicikabultutanagi': 'kik049-yapim-gecici-kabul-tutanagi',

  'kik050-yapim-kesin-kabul-teklif': 'kik050-yapim-kesin-kabul-teklif',
  'kik050': 'kik050-yapim-kesin-kabul-teklif',
  'kik-050': 'kik050-yapim-kesin-kabul-teklif',
  'kik050-0-y': 'kik050-yapim-kesin-kabul-teklif',
  'standart-form-kik050-0-y': 'kik050-yapim-kesin-kabul-teklif',
  'tandart-form-kik050-0-y': 'kik050-yapim-kesin-kabul-teklif',
  'yapim-isleri-kesin-kabul-teklif-belgesi': 'kik050-yapim-kesin-kabul-teklif',
  'yapim-kesin-kabul-teklif-belgesi': 'kik050-yapim-kesin-kabul-teklif',
  'yapim-kesin-kabul-teklif': 'kik050-yapim-kesin-kabul-teklif',
  'kesin-kabul-teklif-belgesi': 'kik050-yapim-kesin-kabul-teklif',
  'kesin-kabul-teklif': 'kik050-yapim-kesin-kabul-teklif',

  'kik051-yapim-kesin-kabul-tutanagi': 'kik051-yapim-kesin-kabul-tutanagi',
  'kik051': 'kik051-yapim-kesin-kabul-tutanagi',
  'kik-051': 'kik051-yapim-kesin-kabul-tutanagi',
  'kik051-0-y': 'kik051-yapim-kesin-kabul-tutanagi',
  'standart-form-kik051-0-y': 'kik051-yapim-kesin-kabul-tutanagi',
  'tandart-form-kik051-0-y': 'kik051-yapim-kesin-kabul-tutanagi',
  'yapim-isleri-kesin-kabul-tutanagi': 'kik051-yapim-kesin-kabul-tutanagi',
  'yapim-kesin-kabul-tutanagi': 'kik051-yapim-kesin-kabul-tutanagi',
  'kesin-kabul-tutanagi': 'kik051-yapim-kesin-kabul-tutanagi',
  'kesinkabultutanagi': 'kik051-yapim-kesin-kabul-tutanagi',

  // Doğrudan Temin Dosyası (Dosya Kapağı)
  'dogrudan-temin-dosyasi': 'dogrudan-temin-dosyasi',
  'dogrudantemindosyasi': 'dogrudan-temin-dosyasi',
  'dogrudan-temin-kapagi': 'dogrudan-temin-dosyasi',
  'dosya-kapagi': 'dogrudan-temin-dosyasi',
  'dosyakapagi': 'dogrudan-temin-dosyasi',
  'ihale-kapagi': 'dogrudan-temin-dosyasi',
  'ihalekapagi': 'dogrudan-temin-dosyasi',
  'kapak': 'dogrudan-temin-dosyasi',
  'kapak-sablonu': 'dogrudan-temin-dosyasi'
}

export function normalizeTemplateKey(str: string | null | undefined): string {
  if (!str) return ''
  let cleaned = str.trim()
  cleaned = cleaned.replace(/^(?:\d+-[a-zA-Z0-9_-]+[/\\])+/g, '')
  cleaned = cleaned
    .replace(/[/\\]index(\.html|\.mustache)?$/i, '')
    .replace(/\.html$/i, '')
    .replace(/\.mustache$/i, '')
    .replace(/^\d+[-_]/, '')
    .toLocaleLowerCase('tr-TR')
    .toLowerCase()
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ş/g, 's')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
  return cleaned
}

export function toCanonicalDocId(docId: string | null | undefined): string {
  if (!docId) return ''
  const clean = normalizeTemplateKey(docId)
  return CANONICAL_TEMPLATE_ALIASES[clean] || clean
}

const CANONICAL_TO_ALIASES_CACHE: Record<string, string[]> = (() => {
  const grouped: Record<string, string[]> = {}
  for (const [alias, canonical] of Object.entries(CANONICAL_TEMPLATE_ALIASES)) {
    if (!grouped[canonical]) {
      grouped[canonical] = [canonical]
    }
    if (!grouped[canonical].includes(alias)) {
      grouped[canonical].push(alias)
    }
  }
  return grouped
})()

/**
 * Bir şablon kimliği veya alias için kanonik kimlik ve ona bağlı tüm alias listesini döner.
 * Eski veritabanı kayıtları veya dosya adlarıyla eşleştirme yaparken kullanılır.
 */
export function getTemplateAliases(docId: string | null | undefined): string[] {
  if (!docId) return []
  const clean = normalizeTemplateKey(docId)
  if (!clean) return []
  const canonical = CANONICAL_TEMPLATE_ALIASES[clean] || clean
  const aliases = CANONICAL_TO_ALIASES_CACHE[canonical]
  if (!aliases) return [clean]
  return aliases.includes(clean) ? aliases : [clean, ...aliases]
}
