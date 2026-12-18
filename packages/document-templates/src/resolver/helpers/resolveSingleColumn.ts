import type { TableColumnMapping } from "../types";
import { toLocativeSuffix, toPossessiveSuffix } from "../../utils/textHelpers";

export interface PrefetchedTableContext {
  dosyaRow: Record<string, any> | null;
  kurumRow: Record<string, any> | null;
  /**
   * Prefetch veya ilk filtresiz fallback sorgusu TANIM_Kurum için kesin sonuç
   * verdiğinde true olur (`kurumRow` dolu ya da tabloda satır yok). Prefetch
   * hata verdiyse false kalır ve eski tekil kolon fallback yolu korunur.
   */
  kurumRowLoaded?: boolean;
  /**
   * TANIM_Kurum prefetch sorgusu (aktif veya hata sonrası filtresiz fallback)
   * hata vermeden tamamlandıysa true olur. Yalnızca başarılı prefetch sonrası
   * boş fallback sonucu "tablo boş" olarak kabul edilir.
   */
  kurumPrefetchCompleted?: boolean;
  personelById: Map<number, Record<string, any>>;
  firmaById: Map<number, Record<string, any>>;
  birimById: Map<number, Record<string, any>>;
  /**
   * Filtresiz `SELECT <kolon> FROM TANIM_Personel LIMIT 1` sorgularını tek
   * sorguya indirmek için kullanılan ilk personel satırı. `null` ise sorgu
   * başarıyla çalışmış ancak tablo boştur; alan hiç yoksa eski sorgu yolu
   * korunur.
   */
  personelFirstRow?: Record<string, any> | null;
  personelFirstRowLoaded?: boolean;
}

export async function resolveSingleColumn(
  rule: TableColumnMapping,
  sablonDegiskeni: string,
  activeDosyaId: number,
  queryExecutor: (sql: string, params: any[]) => Promise<any[]>,
  resolvedPayload: Record<string, any>,
  prefetched?: PrefetchedTableContext,
): Promise<void> {
  try {
    const effectiveRule = { ...rule };
    // Smart normalization for TANIM_Kurum columns
    if (effectiveRule.tablo === "TANIM_Kurum") {
      if (effectiveRule.sutun === "ust_idari_birim") {
        effectiveRule.sutun = "ust_kurum_adi";
      }
    }

    // Smart normalization for DATA_TeminDosyasi columns
    if (effectiveRule.tablo === "DATA_TeminDosyasi") {
      if (effectiveRule.sutun === "hazirlayan_personel_ad") {
        effectiveRule.sutun = "hazirlayan_personel_id";
        effectiveRule.iliskiliTablo = "TANIM_Personel";
        effectiveRule.iliskiliSutun = "ad_soyad";
      } else if (effectiveRule.sutun === "hazirlayan_personel_unvan") {
        effectiveRule.sutun = "hazirlayan_personel_id";
        effectiveRule.iliskiliTablo = "TANIM_Personel";
        effectiveRule.iliskiliSutun = "unvan";
      } else if (effectiveRule.sutun === "hazirlayan_telefon") {
        effectiveRule.sutun = "hazirlayan_personel_id";
        effectiveRule.iliskiliTablo = "TANIM_Personel";
        effectiveRule.iliskiliSutun = "telefon";
      } else if (effectiveRule.sutun === "onaylayan_personel_ad") {
        effectiveRule.sutun = "onay_personel_id";
        effectiveRule.iliskiliTablo = "TANIM_Personel";
        effectiveRule.iliskiliSutun = "ad_soyad";
      } else if (effectiveRule.sutun === "onaylayan_personel_unvan") {
        effectiveRule.sutun = "onay_personel_id";
        effectiveRule.iliskiliTablo = "TANIM_Personel";
        effectiveRule.iliskiliSutun = "unvan";
      } else if (effectiveRule.sutun === "onaylayan_personel_id") {
        effectiveRule.sutun = "onay_personel_id";
      } else if (effectiveRule.sutun === "kazanan_firma_id") {
        effectiveRule.sutun = "firma_id";
      } else if (effectiveRule.sutun === "olusturma_tarihi") {
        effectiveRule.sutun = "dosya_acilis_tarihi";
      } else if (effectiveRule.sutun === "temin_no_clean") {
        effectiveRule.sutun = "temin_no";
      } else if (effectiveRule.sutun === "talep_eden_personel_ad") {
        effectiveRule.sutun = "talep_eden_personel_id";
        effectiveRule.iliskiliTablo = "TANIM_Personel";
        effectiveRule.iliskiliSutun = "ad_soyad";
      } else if (effectiveRule.sutun === "talep_eden_personel_unvan") {
        effectiveRule.sutun = "talep_eden_personel_id";
        effectiveRule.iliskiliTablo = "TANIM_Personel";
        effectiveRule.iliskiliSutun = "unvan";
      } else if (effectiveRule.sutun === "talep_eden_telefon") {
        effectiveRule.sutun = "talep_eden_personel_id";
        effectiveRule.iliskiliTablo = "TANIM_Personel";
        effectiveRule.iliskiliSutun = "telefon";
      } else if (effectiveRule.sutun === "sunan_personel_ad") {
        effectiveRule.sutun = "sunan_personel_id";
        effectiveRule.iliskiliTablo = "TANIM_Personel";
        effectiveRule.iliskiliSutun = "ad_soyad";
      } else if (effectiveRule.sutun === "sunan_personel_unvan") {
        effectiveRule.sutun = "sunan_personel_id";
        effectiveRule.iliskiliTablo = "TANIM_Personel";
        effectiveRule.iliskiliSutun = "unvan";
      } else if (
        effectiveRule.sutun === "sunan_telefon" ||
        effectiveRule.sutun === "irtibat_telefon"
      ) {
        effectiveRule.sutun = "irtibat_yetkilisi_id";
        effectiveRule.iliskiliTablo = "TANIM_Personel";
        effectiveRule.iliskiliSutun = "telefon";
      } else if (effectiveRule.sutun === "isin_suresi") {
        effectiveRule.sutun = "teslim_tarihi";
      } else if (effectiveRule.sutun === "ihale_usulu") {
        effectiveRule.sutun = "ihale_sekli";
      } else if (effectiveRule.sutun === "odenek_tutari") {
        effectiveRule.sutun = "yaklasik_maliyet";
      } else if (effectiveRule.sutun === "butce_tertibi") {
        effectiveRule.sutun = "ekonomik_kod";
      } else if (effectiveRule.sutun === "alim_turu") {
        effectiveRule.sutun = "tur";
      } else if (
        effectiveRule.sutun === "onay_tarihi" ||
        effectiveRule.sutun === "dosya_tarihi"
      ) {
        effectiveRule.sutun = "dosya_acilis_tarihi";
      } else if (
        effectiveRule.sutun === "isin_gerekcesi" ||
        effectiveRule.sutun === "aciklama"
      ) {
        effectiveRule.sutun = "isin_aciklamasi";
      }
    }

    let rawValue: any = undefined;
    let resolvedFromPrefetch = false;
    const sutunKey = effectiveRule.sutun as string | undefined;
    const iliskiliKey = effectiveRule.iliskiliSutun as string | undefined;

    // P1 N+1 Optimizasyonu: Önceden toplu çekilmiş satırlardan (DATA_TeminDosyasi, TANIM_Kurum,
    // toplu TANIM_Personel / TANIM_Firma / TANIM_Birim) doğrudan bellekten oku; yalnızca önbellekte
    // yoksa queryExecutor ile veritabanına git.
    if (prefetched && sutunKey) {
      if (
        effectiveRule.iliskiliTablo &&
        iliskiliKey &&
        effectiveRule.tablo === "DATA_TeminDosyasi" &&
        prefetched.dosyaRow
      ) {
        const fkRaw = prefetched.dosyaRow[sutunKey];
        const fkId = fkRaw !== undefined && fkRaw !== null ? Number(fkRaw) : 0;
        if (!fkId || !Number.isFinite(fkId)) {
          rawValue = undefined;
          resolvedFromPrefetch = true;
        } else if (
          effectiveRule.iliskiliTablo === "TANIM_Personel" &&
          prefetched.personelById.has(fkId)
        ) {
          const pRow = prefetched.personelById.get(fkId)!;
          if (iliskiliKey === "unvan") {
            rawValue =
              (pRow.unvan && String(pRow.unvan).trim()) ||
              (pRow.gorev && String(pRow.gorev).trim()) ||
              "";
          } else {
            rawValue = pRow[iliskiliKey];
          }
          resolvedFromPrefetch = true;
        } else if (
          effectiveRule.iliskiliTablo === "TANIM_Firma" &&
          prefetched.firmaById.has(fkId)
        ) {
          rawValue = prefetched.firmaById.get(fkId)![iliskiliKey];
          resolvedFromPrefetch = true;
        } else if (
          effectiveRule.iliskiliTablo === "TANIM_Birim" &&
          prefetched.birimById.has(fkId)
        ) {
          rawValue = prefetched.birimById.get(fkId)![iliskiliKey];
          resolvedFromPrefetch = true;
        }
      } else if (
        !effectiveRule.iliskiliTablo &&
        effectiveRule.tablo === "DATA_TeminDosyasi" &&
        (!effectiveRule.iliskili_id || effectiveRule.iliskili_id === "id") &&
        prefetched.dosyaRow &&
        Object.prototype.hasOwnProperty.call(prefetched.dosyaRow, sutunKey)
      ) {
        rawValue = prefetched.dosyaRow[sutunKey];
        resolvedFromPrefetch = true;
      } else if (
        !effectiveRule.iliskiliTablo &&
        effectiveRule.tablo === "TANIM_Kurum"
      ) {
        if (
          prefetched.kurumRow &&
          Object.prototype.hasOwnProperty.call(prefetched.kurumRow, sutunKey)
        ) {
          rawValue = prefetched.kurumRow[sutunKey];
          resolvedFromPrefetch = true;
        } else if (
          prefetched.kurumRowLoaded &&
          prefetched.kurumPrefetchCompleted &&
          !prefetched.kurumRow
        ) {
          // Prefetch başarılı ancak aktif kurum kaydı yok; tekil SELECT atma.
          rawValue = undefined;
          resolvedFromPrefetch = true;
        }
      }
    }

    // Filtresiz TANIM_Personel kolonları (örn. Son Alım Fiyat Cetveli) aynı ilk
    // satırı okur. Toplu prefetch varsa kolon başına ayrı LIMIT 1 sorgusu atılmaz.
    if (
      !resolvedFromPrefetch &&
      prefetched?.personelFirstRowLoaded &&
      effectiveRule.tablo === "TANIM_Personel" &&
      !effectiveRule.iliskiliTablo &&
      !effectiveRule.iliskili_id &&
      sutunKey &&
      (!prefetched.personelFirstRow ||
        Object.prototype.hasOwnProperty.call(prefetched.personelFirstRow, sutunKey))
    ) {
      rawValue = prefetched.personelFirstRow?.[sutunKey];
      resolvedFromPrefetch = true;
    }

    if (!resolvedFromPrefetch) {
      let query = "";
      let params: any[] = [];

      if (effectiveRule.iliskiliTablo && effectiveRule.iliskiliSutun) {
        if (
          effectiveRule.iliskiliTablo === "TANIM_Personel" &&
          effectiveRule.iliskiliSutun === "unvan"
        ) {
          query =
            `SELECT COALESCE(NULLIF(p.unvan, ''), NULLIF(p.gorev, ''), '') AS res_val FROM ${effectiveRule.tablo} d LEFT JOIN ${effectiveRule.iliskiliTablo} p ON d.${effectiveRule.sutun} = p.id WHERE d.id = ? LIMIT 1`;
        } else {
          query =
            `SELECT p.${effectiveRule.iliskiliSutun} AS res_val FROM ${effectiveRule.tablo} d LEFT JOIN ${effectiveRule.iliskiliTablo} p ON d.${effectiveRule.sutun} = p.id WHERE d.id = ? LIMIT 1`;
        }
        params = [activeDosyaId];
      } else if (effectiveRule.iliskili_id) {
        query =
          `SELECT ${effectiveRule.sutun} AS res_val FROM ${effectiveRule.tablo} WHERE ${effectiveRule.iliskili_id} = ? LIMIT 1`;
        params = [activeDosyaId];
      } else if (
        effectiveRule.tablo &&
        effectiveRule.tablo.toLowerCase().startsWith("data_")
      ) {
        query =
          `SELECT ${effectiveRule.sutun} AS res_val FROM ${effectiveRule.tablo} WHERE id = ? LIMIT 1`;
        params = [activeDosyaId];
      } else {
        query =
          `SELECT ${effectiveRule.sutun} AS res_val FROM ${effectiveRule.tablo} LIMIT 1`;
      }

      const res = await queryExecutor(query, params);
      if (
        effectiveRule.tablo === "TANIM_Kurum" &&
        !effectiveRule.iliskiliTablo &&
        prefetched &&
        prefetched.kurumPrefetchCompleted &&
        !prefetched.kurumRow &&
        Array.isArray(res) &&
        res.length === 0
      ) {
        // İlk filtresiz fallback sorgusu da boş döndüyse tabloda çözümlenecek
        // kurum satırı yoktur; sonraki alanlar için aynı sorguları tekrarlama.
        prefetched.kurumRow = null;
        prefetched.kurumRowLoaded = true;
      }
      const firstRow = res?.[0];
      rawValue = firstRow?.res_val !== undefined
        ? firstRow.res_val
        : sutunKey && firstRow?.[sutunKey] !== undefined
        ? firstRow[sutunKey]
        : iliskiliKey && firstRow?.[iliskiliKey] !== undefined
        ? firstRow[iliskiliKey]
        : undefined;
    }

    // Dynamic fallback for sunulacakMakamAdi: First check DATA_TeminDosyasi, then TANIM_Kurum
    if (sablonDegiskeni === "sunulacakMakamAdi") {
      try {
        let kurumRow: any = prefetched?.kurumRow || null;
        if (!kurumRow && !prefetched?.kurumRowLoaded) {
          const kRes = await queryExecutor(
            "SELECT kurum_adi, ust_kurum_adi, makam_adi, sunulacak_makam_secimi, sunulacak_kurum_adi, makam_adi_custom FROM TANIM_Kurum LIMIT 1",
            [],
          );
          if (kRes?.[0]) {
            kurumRow = kRes[0];
          } else if (
            prefetched &&
            prefetched.kurumPrefetchCompleted &&
            Array.isArray(kRes)
          ) {
            prefetched.kurumRow = null;
            prefetched.kurumRowLoaded = true;
          }
        }

        const secim = kurumRow?.sunulacak_makam_secimi || "makam";
        const activeKurumMakam = secim === "kurum"
          ? (kurumRow?.sunulacak_kurum_adi || kurumRow?.makam_adi || kurumRow?.kurum_adi || "")
          : (kurumRow?.makam_adi_custom || kurumRow?.makam_adi || (kurumRow?.kurum_adi ? `${kurumRow.kurum_adi} MAKAMINA` : ""));

        let dosyaMakam = rawValue ? String(rawValue).trim() : "";
        if (!dosyaMakam && activeDosyaId) {
          if (prefetched?.dosyaRow) {
            if (
              prefetched.dosyaRow.sunulacak_makam &&
              String(prefetched.dosyaRow.sunulacak_makam).trim()
            ) {
              dosyaMakam = String(prefetched.dosyaRow.sunulacak_makam).trim();
            }
          } else {
            const dRes = await queryExecutor(
              "SELECT sunulacak_makam FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1",
              [activeDosyaId],
            );
            if (
              dRes?.[0]?.sunulacak_makam &&
              String(dRes[0].sunulacak_makam).trim()
            ) {
              dosyaMakam = String(dRes[0].sunulacak_makam).trim();
            }
          }
        }

        // Eğer dosyadaki değer çıplak kurum adıysa (veya boşsa) ve kullanıcı "Makam Adı"nı (örn: GÜNEYYURT BELEDİYE BAŞKANLIK MAKAMINA) seçtiyse aktif makam adını uygula!
        const isBareKurum = Boolean(
          dosyaMakam && (
            dosyaMakam === kurumRow?.kurum_adi ||
            dosyaMakam === kurumRow?.sunulacak_kurum_adi ||
            (kurumRow?.kurum_adi && dosyaMakam.toLocaleLowerCase('tr-TR') === String(kurumRow.kurum_adi).toLocaleLowerCase('tr-TR')) ||
            (kurumRow?.sunulacak_kurum_adi && dosyaMakam.toLocaleLowerCase('tr-TR') === String(kurumRow.sunulacak_kurum_adi).toLocaleLowerCase('tr-TR')) ||
            (activeKurumMakam && activeKurumMakam.toLocaleUpperCase('tr-TR').includes('MAKAM') &&
              !dosyaMakam.toLocaleUpperCase('tr-TR').includes('MAKAM') &&
              !dosyaMakam.toLocaleUpperCase('tr-TR').endsWith('NE') &&
              !dosyaMakam.toLocaleUpperCase('tr-TR').endsWith('NA'))
          ),
        );

        if (!dosyaMakam || (secim === "makam" && isBareKurum && activeKurumMakam)) {
          rawValue = activeKurumMakam || dosyaMakam;
        } else {
          rawValue = dosyaMakam;
        }
      } catch (e) {}
    }

    // Smart normalization for alimTuru
    if (
      sablonDegiskeni === "alimTuru" ||
      (effectiveRule.tablo === "DATA_TeminDosyasi" &&
        effectiveRule.sutun === "tur")
    ) {
      const raw = String(rawValue || "").trim().toLowerCase();
      if (raw === "mal" || raw === "malzeme") {
        rawValue = "mal alımı";
      } else if (raw === "hizmet") {
        rawValue = "hizmet alımı";
      } else if (raw === "yapim" || raw === "yapım" || raw === "yapim_isi") {
        rawValue = "yapım işi";
      } else if (raw === "danismanlik" || raw === "danışmanlık") {
        rawValue = "danışmanlık hizmet alımı";
      }
    }

    // Dynamic fallback for aciklama / isinAciklamasi if empty in DATA_TeminDosyasi
    if (
      (sablonDegiskeni === "aciklama" ||
        sablonDegiskeni === "isinAciklamasi") &&
      (!rawValue || String(rawValue).trim() === "")
    ) {
      try {
        if (prefetched?.dosyaRow) {
          rawValue = prefetched.dosyaRow.isin_aciklamasi || prefetched.dosyaRow.konu || "";
        } else {
          const dosyaRes = await queryExecutor(
            "SELECT isin_aciklamasi, konu FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1",
            [activeDosyaId],
          );
          if (dosyaRes?.[0]) {
            rawValue = dosyaRes[0].isin_aciklamasi || dosyaRes[0].konu || "";
          }
        }
      } catch (e) {}
    }

    // Dynamic fallback for ihtiyacYeri from TANIM_Birim or TANIM_Kurum
    if (
      sablonDegiskeni === "ihtiyacYeri" &&
      (!rawValue || String(rawValue).trim() === "" ||
        String(rawValue).trim() === "Müdürlüğümüzün")
    ) {
      try {
        let foundIhtiyacYeri = "";

        if (activeDosyaId) {
          let bRow: any = null;
          if (prefetched?.dosyaRow) {
            const bId = Number(prefetched.dosyaRow.birim_id);
            const prefBirim = bId > 0 ? prefetched.birimById.get(bId) : undefined;
            bRow = {
              ihtiyac_yeri: prefetched.dosyaRow.ihtiyac_yeri,
              ihtiyac_yeri_eki: prefBirim?.ihtiyac_yeri_eki,
              birim_adi: prefBirim?.birim_adi,
            };
          } else {
            const bRes = await queryExecutor(
              `SELECT d.ihtiyac_yeri, b.ihtiyac_yeri_eki, b.birim_adi 
               FROM DATA_TeminDosyasi d 
               LEFT JOIN TANIM_Birim b ON d.birim_id = b.id 
               WHERE d.id = ? LIMIT 1`,
              [activeDosyaId],
            );
            bRow = bRes?.[0] || null;
          }
          if (bRow) {
            if (bRow.ihtiyac_yeri && String(bRow.ihtiyac_yeri).trim()) {
              foundIhtiyacYeri = String(bRow.ihtiyac_yeri).trim();
            } else if (
              bRow.ihtiyac_yeri_eki && String(bRow.ihtiyac_yeri_eki).trim()
            ) {
              let parsed = String(bRow.ihtiyac_yeri_eki).trim();
              if (parsed.startsWith("[") && parsed.endsWith("]")) {
                try {
                  const arr = JSON.parse(parsed);
                  if (Array.isArray(arr) && arr.length > 0 && arr[0]) {
                    parsed = arr[0];
                  }
                } catch (e) {}
              }
              if (parsed && parsed !== "[]") {
                foundIhtiyacYeri = parsed;
              }
            }
          }
        }

        if (!foundIhtiyacYeri) {
          let kRow: any = prefetched?.kurumRow || null;
          if (!kRow && !prefetched?.kurumRowLoaded) {
            const kRes = await queryExecutor(
              "SELECT alt_kurum_bizim, alt_kurum_bulunma, alt_kurum_tipi, kurum_tipi, kurum_adi FROM TANIM_Kurum LIMIT 1",
              [],
            );
            kRow = kRes?.[0] || null;
            if (
              !kRow &&
              prefetched &&
              prefetched.kurumPrefetchCompleted &&
              Array.isArray(kRes)
            ) {
              prefetched.kurumRow = null;
              prefetched.kurumRowLoaded = true;
            }
          }
          if (kRow) {
            if (
              kRow.alt_kurum_bulunma && String(kRow.alt_kurum_bulunma).trim()
            ) {
              foundIhtiyacYeri = kRow.alt_kurum_bulunma.trim();
            } else if (
              kRow.alt_kurum_bizim && String(kRow.alt_kurum_bizim).trim()
            ) {
              foundIhtiyacYeri = toLocativeSuffix(kRow.alt_kurum_bizim.trim());
            } else if (kRow.alt_kurum_tipi) {
              const map: Record<string, string> = {
                belediye: "Belediyemizde",
                mudurluk: "Müdürlüğümüzde",
                bakanlik: "Bakanlığımızda",
                valilik: "Valiliğimizde",
                kaymakamlik: "Kaymakamlığımızda",
                universite: "Üniversitemizde",
                il_ozel: "İl Özel İdaremizde",
                koy: "Muhtarlığımızda",
                sgk: "Müdürlüğümüzde",
                kurul: "Kurulumuzda",
                diger: "İdaremizde",
              };
              foundIhtiyacYeri = map[kRow.alt_kurum_tipi] || "İdaremizde";
            } else if (kRow.kurum_tipi === "belediye") {
              foundIhtiyacYeri = "Belediyemizde";
            } else if (kRow.kurum_tipi === "ozel_butce") {
              foundIhtiyacYeri = "Üniversitemizde";
            } else if (kRow.kurum_tipi === "duzenleyici") {
              foundIhtiyacYeri = "Kurulumuzda";
            } else if (kRow.kurum_tipi === "genel_butce") {
              foundIhtiyacYeri = "Müdürlüğümüzde";
            } else {
              foundIhtiyacYeri = "İdaremizde";
            }
          }
        }

        if (foundIhtiyacYeri && foundIhtiyacYeri !== "[]") {
          rawValue = foundIhtiyacYeri;
        }
      } catch (e) {}
    }

    // Avans şartları boolean/integer (0/1) -> resmi belge metni
    if (
      effectiveRule.tablo === "DATA_TeminDosyasi" &&
      effectiveRule.sutun === "avans_verilecek_mi" &&
      rawValue !== undefined &&
      rawValue !== null &&
      String(rawValue).trim() !== ""
    ) {
      if (rawValue === 1 || rawValue === true || String(rawValue).trim() === "1") {
        rawValue = "Avans verilecektir.";
      } else if (rawValue === 0 || rawValue === false || String(rawValue).trim() === "0") {
        rawValue = "Avans verilmeyecektir.";
      }
    }

    // Teslim süresi (gün) -> resmi belge metni
    if (
      effectiveRule.tablo === "DATA_TeminDosyasi" &&
      effectiveRule.sutun === "teslim_gun" &&
      sablonDegiskeni === "sure" &&
      rawValue !== undefined &&
      rawValue !== null &&
      Number.isFinite(Number(rawValue)) &&
      Number(rawValue) > 0
    ) {
      rawValue = `${Number(rawValue)} Gün`;
    }

    // Sanitize empty JSON array or corrupt quoted string
    if (
      typeof rawValue === "string" &&
      (rawValue.trim() === "[]" || rawValue.trim() === '[""]' || rawValue.trim() === '""')
    ) {
      rawValue = "";
    }

    // Handle stringified JSON arrays
    if (
      typeof rawValue === "string" &&
      (rawValue.trim().startsWith("[") || rawValue.trim().startsWith("{"))
    ) {
      try {
        const parsedJson = JSON.parse(rawValue);
        if (Array.isArray(parsedJson) && parsedJson.length === 0) {
          resolvedPayload[sablonDegiskeni] = rule.varsayilan ?? "";
        } else {
          resolvedPayload[sablonDegiskeni] = parsedJson;
        }
      } catch (e) {
        resolvedPayload[sablonDegiskeni] = rawValue;
      }
    } else {
      resolvedPayload[sablonDegiskeni] =
        rawValue !== undefined && rawValue !== null &&
          String(rawValue).trim() !== ""
          ? rawValue
          : (rule.varsayilan ?? "");
    }
  } catch (err) {
    resolvedPayload[sablonDegiskeni] = rule.varsayilan ?? "";
  }
}
