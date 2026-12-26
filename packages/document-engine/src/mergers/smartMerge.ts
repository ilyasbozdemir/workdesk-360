/**
 * Belge Akıllı Birleştirme Modülü (Smart Merge / Rebase)
 * - Kaydedilmiş kullanıcı düzenlemelerini (notlar, açıklamalar, özel metinler) korur.
 * - Kaynak veritabanından gelen yeni kalemleri, güncel miktarları ve güncel antet verilerini güvenle ekler.
 */

export interface SmartMergeOptions {
  /**
   * Kalem eşleştirmede kullanılacak birincil anahtarlar (varsayılan: ['id', 'tasinirKodu', 'tasinir_kodu', 'siraNo'])
   */
  itemMatchKeys?: string[]
  /**
   * Kalemlerde kaynak verinin öncelikli olduğu alanlar (örn. miktar, birim, kdv, fiyat)
   */
  sourcePriorityFields?: string[]
  /**
   * Dosyada komisyon veya yetkili personel güncellendiğinde, belgedeki eski komisyon kadrosunu
   * ve onay yetkililerini veritabanındaki taze kadroyla ezer (Smart Rebase).
   */
  overwritePersonnel?: boolean | 'titles-and-commissions'
  /**
   * Kullanıcının bilerek temizlediği alan adları — bu alanlar taze DB verisiyle yeniden doldurulmaz.
   */
  clearedFields?: Iterable<string>
}

const DEFAULT_ITEM_MATCH_KEYS = ['id', 'tasinirKodu', 'tasinir_kodu', 'siraNo', 'sira_no']
const DEFAULT_SOURCE_PRIORITY_FIELDS = [
  'siraNo',
  'sira_no',
  'malzemeAdi',
  'kalemAdi',
  'kalem_adi',
  'ad',
  'pozNo',
  'hizmetKodu',
  'tasinirKodu',
  'miktar',
  'birim',
  'birimi',
  'kdvOrani',
  'kdv_orani',
  'birimFiyat',
  'birim_fiyat',
  'toplamTutar',
  'toplam_tutar'
]

function parsePositiveId(raw: unknown): string | null {
  if (raw === undefined || raw === null) return null
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? String(raw) : null
  }
  const str = String(raw).trim()
  if (!str) return null
  const num = Number(str)
  if (!Number.isNaN(num)) {
    return Number.isFinite(num) && num > 0 ? String(num) : null
  }
  return str
}

/**
 * İki kalem nesnesinin aynı kaleme ait olup olmadığını kontrol eder.
 */
function isSameItem(a: any, b: any, matchKeys: string[]): boolean {
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
  // Her iki kalemde de geçerli birincil kimlik (id > 0) varsa, farklı id'ler kesinlikle farklı kalemdir
  // (silinen kalem ile aynı siraNo'yu alan yeni kalemin yanlış eşleşmesini önler).
  const aId = parsePositiveId(a.id)
  const bId = parsePositiveId(b.id)
  if (aId !== null && bId !== null) {
    return aId === bId
  }
  for (const key of matchKeys) {
    if (a[key] !== undefined && b[key] !== undefined && a[key] !== null && b[key] !== null) {
      if (String(a[key]).trim() === String(b[key]).trim() && String(a[key]).trim() !== '') {
        return true
      }
    }
  }
  return false
}

/**
 * @purpose Kaydedilmiş snapshot ile veritabanından taze çözümlenen veriyi akıllıca birleştirir (Rebase / Smart Merge).
 * @source DATA_TeminBelgeSnapshot (kullanıcı düzenlemeleri) + Canlı SQLite tabloları (taze kalemler/fiyatlar)
 * @scope dosyaId, templateKey
 * @usedBy DocumentEngine.loadOrCreateDocument, DocumentPreviewModalV3
 * @see packages/document-engine/src/DocumentEngine.ts
 *
 * Kullanıcının manuel düzenlemelerini korur (açıklamalar, unvanlar, sunulacak makam vb.).
 * Canlı veritabanından eklenen yeni kalemleri ve güncel fiyatları güvenle snapshot'a ekler.
 */
export function smartMergeDocumentData<T extends Record<string, unknown> = Record<string, unknown>>(
  existingSnapshot: T,
  freshSourceData: T,
  options?: SmartMergeOptions
): T {
  if (!existingSnapshot) return { ...freshSourceData }
  if (!freshSourceData) return { ...existingSnapshot }
  if (
    (existingSnapshot.snapshot as { locked?: boolean } | undefined)?.locked === true ||
    existingSnapshot.isLocked === true ||
    existingSnapshot.is_locked === true ||
    existingSnapshot.is_locked === 1
  ) {
    return { ...existingSnapshot }
  }

  const matchKeys = options?.itemMatchKeys || DEFAULT_ITEM_MATCH_KEYS
  const sourcePriorityFields = options?.sourcePriorityFields || DEFAULT_SOURCE_PRIORITY_FIELDS

  const merged: Record<string, unknown> = { ...existingSnapshot }
  const clearedFields = new Set<string>(options?.clearedFields ?? [])
  const rawCleared = existingSnapshot._clearedFields
  if (Array.isArray(rawCleared)) {
    for (const f of rawCleared) {
      if (typeof f === 'string' && f.trim()) clearedFields.add(f.trim())
    }
  }

  // Aynı anlamı taşıyan unvan alanı takma adları (örn. harcamaYetkilisiUnvan / Unvani)
  // tek alan gibi ele alınır: biri temizlendiyse diğeri taze kaynaktan doldurulmaz.
  const FIELD_ALIAS_GROUPS: Record<string, string[]> = {
    harcamaYetkilisiUnvan: ['harcamaYetkilisiUnvani', 'onaylayanPersonelUnvan'],
    harcamaYetkilisiUnvani: ['harcamaYetkilisiUnvan', 'onaylayanPersonelUnvan'],
    onaylayanPersonelUnvan: ['harcamaYetkilisiUnvan', 'harcamaYetkilisiUnvani'],
    gerceklestirmeGorevlisiUnvan: ['gerceklestirmeGorevlisiUnvani'],
    gerceklestirmeGorevlisiUnvani: ['gerceklestirmeGorevlisiUnvan'],
  }
  const isCleared = (key: string): boolean =>
    clearedFields.has(key) || (FIELD_ALIAS_GROUPS[key] ?? []).some((alias) => clearedFields.has(alias))

  const isNonEmptyValue = (v: unknown): boolean => {
    if (v === undefined || v === null) return false
    if (typeof v === 'string') return v.trim().length > 0
    if (Array.isArray(v)) return v.length > 0
    return true
  }

  // 1. Antet ve genel üst verileri kaynaktan güncelle (boş taze veri dolu snapshot'ı ezmez)
  const headerFields = [
    'antetSatirlari',
    'kurumUst',
    'kurumAdi',
    'mudurluk',
    'harcamaBirimi',
    'birimAdi',
    'dosyaNo',
    'dosyaTarihi',
    'detsisNo',
    'solLogo',
    'sagLogo'
  ]
  for (const hf of headerFields) {
    if (isCleared(hf)) continue
    const freshVal = freshSourceData[hf]
    if (isNonEmptyValue(freshVal)) {
      merged[hf] = freshVal
    } else if (merged[hf] === undefined && freshVal !== undefined) {
      merged[hf] = freshVal
    }
  }

  // 1.1 Evrak sayısı (tek otorite: dosya tablosu / freshSourceData)
  // Snapshot'ta preserve edilmez; _clearedFields'te olsa bile taze kaynaktan alınır.
  for (const ek of ['evrakSayisi', 'evrakNo'] as const) {
    const freshVal = String(freshSourceData[ek] ?? '').trim().replace(/^Z-/i, '')
    if (freshVal) {
      merged[ek] = freshVal
    }
  }

  // 1.2 Komisyon ve Yetkili Personel Güncellemesi
  // - overwritePersonnel === true: Tam güncelleme (Yenile / syncWithSource)
  // - overwritePersonnel === 'titles-and-commissions': Açılışta komisyon kadrosunu ve
  //   aynı kişinin değişen unvanını tazeler; kullanıcının elle değiştirdiği isimleri korur.
  if (options?.overwritePersonnel === true) {
    const commissionPersonnelFields = [
      'komisyonUyeleri',
      'komisyon',
      'fiyatArastirmaGorevlileri',
      'fiyatKomisyonu',
      'fiyatArastirmaKomisyonu',
      'muayeneKomisyonu',
      'muayeneKabulKomisyonu',
      'personelListesi',
      'gorevliler',
      'gorevlendirilenler',
      'dagitimListesi',
      'harcamaYetkilisiAdi',
      'harcamaYetkilisiUnvan',
      'harcamaYetkilisiUnvani',
      'onaylayanPersonelAdi',
      'onaylayanPersonelUnvan',
      'baskanAdi',
      'baskanUnvan',
      'hazirlayanPersonelAdi',
      'hazirlayanPersonelUnvan',
      'talepEdenPersonelAdi',
      'talepEdenPersonelUnvan',
      'gerceklestirmeGorevlisiAdi',
      'gerceklestirmeGorevlisiUnvan',
      'gerceklestirmeGorevlisiUnvani',
      'muhasebeYetkilisiAdi',
      'muhasebeYetkilisi',
      'muhasebeYetkilisiUnvan',
      'mutemetAdi',
      'mutemetUnvan',
      'slots',
      'rota',
      'routeOverrides'
    ]
    for (const cpf of commissionPersonnelFields) {
      // Kullanıcının bilerek temizlediği alanlar asla kaynaktan geri doldurulmaz.
      if (isCleared(cpf)) continue
      const freshVal = freshSourceData[cpf]
      if (freshVal === undefined || freshVal === null) continue
      if (typeof freshVal === 'string' && freshVal.trim() === '') continue
      if (Array.isArray(freshVal) && freshVal.length === 0) continue
      merged[cpf] = freshVal
    }
  } else if (options?.overwritePersonnel === 'titles-and-commissions') {
    const commissionArrayFields = [
      'komisyonUyeleri',
      'komisyon',
      'fiyatArastirmaGorevlileri',
      'fiyatKomisyonu',
      'fiyatArastirmaKomisyonu',
      'muayeneKomisyonu',
      'muayeneKabulKomisyonu',
      'gorevliler',
      'gorevlendirilenler',
      'dagitimListesi'
    ]
    const hasExplicitLiveCommission = Boolean(
      (freshSourceData as Record<string, unknown>)._hasLiveDossierCommission
    )
    for (const caf of commissionArrayFields) {
      // Kullanıcının bilerek temizlediği komisyon listeleri kaynaktan geri doldurulmaz.
      if (isCleared(caf)) continue
      if (Object.prototype.hasOwnProperty.call(freshSourceData, caf)) {
        const freshVal = freshSourceData[caf]
        if (Array.isArray(freshVal) && (freshVal.length > 0 || hasExplicitLiveCommission)) {
          merged[caf] = freshVal
        }
      }
    }

    const nameTitlePairs: Array<[string, string[]]> = [
      ['harcamaYetkilisiAdi', ['harcamaYetkilisiUnvan', 'harcamaYetkilisiUnvani']],
      ['onaylayanPersonelAdi', ['onaylayanPersonelUnvan']],
      ['baskanAdi', ['baskanUnvan']],
      ['hazirlayanPersonelAdi', ['hazirlayanPersonelUnvan']],
      ['talepEdenPersonelAdi', ['talepEdenPersonelUnvan']],
      ['gerceklestirmeGorevlisiAdi', ['gerceklestirmeGorevlisiUnvan', 'gerceklestirmeGorevlisiUnvani']],
      ['muhasebeYetkilisiAdi', ['muhasebeYetkilisiUnvan']],
      ['mutemetAdi', ['mutemetUnvan']]
    ]
    const normStr = (v: unknown) => String(v ?? '').trim().toLocaleLowerCase('tr-TR')
    for (const [nameKey, titleKeys] of nameTitlePairs) {
      // Kullanıcının bilerek temizlediği personel alanı kaynaktan geri doldurulmaz.
      if (isCleared(nameKey)) continue
      const snapName = normStr(existingSnapshot[nameKey])
      const freshName = normStr(freshSourceData[nameKey])
      // İsim boşsa kaynaktan doldur; doluysa ve kullanıcı değiştirdiyse koru
      if (!snapName && freshName) {
        merged[nameKey] = freshSourceData[nameKey]
      }
      // Yalnızca aynı kişi (veya snapshot ismi boş + kaynak ismi dolu) ise güncel unvanı yansıt;
      // kaynakta isim boşsa kullanıcının manuel unvanını asla ezme.
      const isSamePerson = snapName === freshName || (!snapName && Boolean(freshName))
      if (isSamePerson && Boolean(freshName)) {
        for (const tk of titleKeys) {
          // Kullanıcının bilerek temizlediği unvan alanı da kaynaktan geri doldurulmaz.
          if (isCleared(tk)) continue
          const freshTitle = freshSourceData[tk]
          if (typeof freshTitle === 'string' && freshTitle.trim() !== '') {
            merged[tk] = freshTitle
          }
        }
      }
    }
  }

  // Sunulacak makam güncellemesi: Eğer mevcut snapshot'ta yalnızca çıplak kurum adı yazıyorsa fakat taze kaynaktan makam geldiyse güncelle
  const freshMakam = freshSourceData.sunulacakMakamAdi || freshSourceData.sunulacakMakam
  if (freshMakam) {
    const existingMakam = String(existingSnapshot.sunulacakMakamAdi ?? existingSnapshot.sunulacakMakam ?? '').trim()
    const kAdi = String(freshSourceData.kurumAdi || existingSnapshot.kurumAdi || '').trim()
    const sKurum = String((freshSourceData as any).sunulacakKurumAdi || (existingSnapshot as any).sunulacakKurumAdi || '').trim()
    const isBareKurum = Boolean(
      existingMakam &&
      ((kAdi && existingMakam.toLowerCase() === kAdi.toLowerCase()) ||
       (sKurum && existingMakam.toLowerCase() === sKurum.toLowerCase()))
    )
    if (isBareKurum) {
      merged.sunulacakMakamAdi = freshMakam
      merged.sunulacakMakam = freshMakam
    }
  }

  // 2. Kalem dizilerini (ihtiyacKalemleri, kalemler, items, malzemeler, fiyatKalemleri) akıllı birleştir
  const arrayFieldNames = ['ihtiyacKalemleri', 'kalemler', 'items', 'malzemeler', 'fiyatKalemleri']

  for (const arrField of arrayFieldNames) {
    const existingArr = existingSnapshot[arrField]
    const freshArr = freshSourceData[arrField]

    // Kullanıcının bilerek temizlediği liste taze kaynaktan geri doldurulmaz.
    if (isCleared(arrField)) {
      if (Array.isArray(existingArr)) merged[arrField] = [...existingArr]
      continue
    }

    if (Array.isArray(freshArr)) {
      if (!Array.isArray(existingArr) || existingArr.length === 0) {
        merged[arrField] = [...freshArr]
        continue
      }

      const mergedList: unknown[] = []
      const usedIndices = new Set<number>()

      // Taze kaynaktaki her kalemi incele; bir eski kalem en fazla bir taze kalemle eşleşebilir
      for (let i = 0; i < freshArr.length; i++) {
        const freshItem = freshArr[i]
        let existingIdx = -1
        for (let j = 0; j < existingArr.length; j++) {
          if (usedIndices.has(j)) continue
          if (isSameItem(existingArr[j], freshItem, matchKeys)) {
            existingIdx = j
            break
          }
        }
        const existingItem = existingIdx >= 0 ? existingArr[existingIdx] : undefined
        if (existingIdx >= 0) {
          usedIndices.add(existingIdx)
        }

        if (existingItem) {
          // Mevcut kalem: Kullanıcının özel düzenlemelerini koru, kaynaktaki ad/kod/miktar/fiyat alanlarını güncelle
          const combinedItem = { ...existingItem }
          for (const spf of sourcePriorityFields) {
            if (freshItem[spf] !== undefined) {
              combinedItem[spf] = freshItem[spf]
            }
          }
          // Özellik/açıklama boşsa kaynaktan doldur; kullanıcı özel metin yazdıysa koru
          if ((!combinedItem.ozelligi || String(combinedItem.ozelligi).trim() === '') && freshItem.ozelligi) {
            combinedItem.ozelligi = freshItem.ozelligi
          }
          if ((!combinedItem.aciklama || String(combinedItem.aciklama).trim() === '') && freshItem.aciklama) {
            combinedItem.aciklama = freshItem.aciklama
          }
          mergedList.push(combinedItem)
        } else {
          // Yeni eklenen kalem: Doğrudan ekle
          mergedList.push({ ...freshItem })
        }
      }

      merged[arrField] = mergedList
    }
  }

  // 2.1 İstekli firma listelerini (firmalar, istekliFirmalar) akıllı birleştir:
  // Dosyadaki güncel firma bilgileri/teklifleri eklenirken kullanıcının mevcut satırdaki özel notları korunur.
  const firmArrayFields = ['firmalar', 'istekliFirmalar']
  const firmMatchKeys = ['temin_firma_id', 'firma_id', 'firmaId', 'id', 'vergiNo', 'vergi_no', 'unvan']
  const firmSourceFields = [
    'id',
    'temin_firma_id',
    'firma_id',
    'firmaId',
    'unvan',
    'firmaAdi',
    'vergiNo',
    'vergi_no',
    'adres',
    'telefon',
    'eposta',
    'email',
    'teklifBedeli',
    'teklif_bedeli',
    'teklifToplami',
    'teklif_toplami',
    'toplamTutar',
    'toplam_tutar',
    'kazandi_mi',
    'kazanan_mi',
    'isWinner',
    'siraNo',
    'siralama'
  ]
  for (const firmField of firmArrayFields) {
    const existingFirms = existingSnapshot[firmField]
    const freshFirms = freshSourceData[firmField]
    if (isCleared(firmField)) {
      if (Array.isArray(existingFirms)) merged[firmField] = [...existingFirms]
      continue
    }
    if (Array.isArray(freshFirms) && freshFirms.length > 0) {
      if (!Array.isArray(existingFirms) || existingFirms.length === 0) {
        merged[firmField] = [...freshFirms]
        continue
      }
      const used = new Set<number>()
      const nextFirms: unknown[] = []
      for (const ff of freshFirms) {
        let matchIdx = -1
        for (let j = 0; j < existingFirms.length; j++) {
          if (used.has(j)) continue
          if (isSameItem(existingFirms[j], ff, firmMatchKeys)) {
            matchIdx = j
            break
          }
        }
        if (matchIdx >= 0) {
          used.add(matchIdx)
          const combined = { ...(existingFirms[matchIdx] as Record<string, unknown>) }
          for (const fsf of firmSourceFields) {
            if ((ff as Record<string, unknown>)[fsf] !== undefined) {
              combined[fsf] = (ff as Record<string, unknown>)[fsf]
            }
          }
          nextFirms.push(combined)
        } else {
          nextFirms.push({ ...(ff as Record<string, unknown>) })
        }
      }
      merged[firmField] = nextFirms
    }
  }

  // 3. Kaynak dinamik parasal tutarları ve para birimini güncelle
  const sourceAmountFields = [
    'yaklasikMaliyet',
    'yaklasik_maliyet',
    'toplamTutar',
    'toplam_tutar',
    'kdvTutari',
    'kdv_tutari',
    'genelToplam',
    'genel_toplam',
    'grandTotal',
    'paraBirimi'
  ]
  for (const saf of sourceAmountFields) {
    // Kullanıcının bilerek temizlediği tutar/para birimi alanları kaynaktan geri doldurulmaz.
    if (isCleared(saf)) continue
    if (freshSourceData[saf] !== undefined && freshSourceData[saf] !== null) {
      merged[saf] = freshSourceData[saf]
    }
  }

  // 4. Eksik veya boş olan alanları taze kaynaktan tamamla
  // - Kullanıcının bilerek sildiği alanlar (`clearedFields`) asla geri doldurulmaz.
  // - Snapshot'ta dolu olan değerler korunur; yalnızca undefined/null veya (bilinçli silinmemiş)
  //   boş string / boş dizi alanları taze dolu DB verisiyle beslenir.
  // - sunulacakMakamAdi / sunulacakMakam adanmış bloğun (Adım 2a) kapsamındadır;
  //   genel boş-string doldurmasından muaf tutulur (kullanıcının bilerek boşalttığı değer korunur).
  const MAKAM_HANDLED_KEYS = new Set(['sunulacakMakamAdi', 'sunulacakMakam'])
  for (const [key, value] of Object.entries(freshSourceData)) {
    if (isCleared(key)) continue
    if (MAKAM_HANDLED_KEYS.has(key)) continue
    const current = merged[key]
    if (current === undefined) {
      merged[key] = value
    } else if (current === null && isNonEmptyValue(value)) {
      merged[key] = value
    } else if (typeof current === 'string' && current.trim() === '' && isNonEmptyValue(value)) {
      merged[key] = value
    } else if (
      key.toLowerCase().includes('saat') &&
      typeof current === 'string' &&
      (/^\d{2}[./]\d{2}[./]\d{4}$/.test(current.trim()) ||
        /^\d{4}-\d{2}-\d{2}$/.test(current.trim())) &&
      isNonEmptyValue(value)
    ) {
      // Eski mappingResolver hatası nedeniyle snapshot'ta tarih formatında ("22.10.2025")
      // kalmış saat alanlarını taze kaynaktan gelen saat değeriyle onar.
      merged[key] = value
    } else if (Array.isArray(current) && current.length === 0 && Array.isArray(value) && value.length > 0) {
      merged[key] = value
    }
  }

  return merged as T
}

