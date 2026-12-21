/**
 * Formats an evrak sayısı into official EBYS/DETSIS format ([DETSIS]-[SDP]-[SAYI]) as in İhtiyaç Listesi.
 */
export function formatOfficialEvrakSayisi(options: {
  evrakSayisi?: string | null;
  detsisNo?: string | null;
  tur?: string | null;
  sayisi?: string | number | null;
  teminNo?: string | null;
  yil?: number | string | null;
}): string {
  const raw = String(options.evrakSayisi || '').trim();
  const strippedZ = raw.replace(/^Z-/i, '').trim();
  if (strippedZ && /^(?:E-)?\d+-\d+\.\d+-\d{4}\/\d+$/i.test(strippedZ)) {
    return strippedZ;
  }

  const current = strippedZ
    .replace(/^E-/i, '')
    .replace(/^-+/, '')
    .trim();
  if (current && !current.includes('/') && /^\d+-\d+\.\d+-\d+$/.test(current)) {
    return current;
  }

  const detsis = String(options.detsisNo || '').trim() || '10234521';
  const rawTur = String(options.tur || 'mal').toLowerCase();
  let sdpAltKodu = '01';
  if (rawTur.includes('hizmet') || rawTur.includes('danismanlik')) {
    sdpAltKodu = '02';
  } else if (rawTur.includes('yapim')) {
    sdpAltKodu = '03';
  }
  const sdpKodu = `934.${sdpAltKodu}`;

  const cleanTeminNo = String(options.teminNo || '').trim();
  const teminMatch = cleanTeminNo.match(/^(\d{4})\/(\d+)$/);
  if (teminMatch) {
    return `${detsis}-${sdpKodu}-${teminMatch[1]}/${parseInt(teminMatch[2], 10)}`;
  }

  let seqNumber = 1;
  const numSource = String(options.sayisi || options.teminNo || current || '');
  if (numSource) {
    const parts = numSource.split(/[/_ -]+/);
    for (let i = parts.length - 1; i >= 0; i--) {
      const n = parseInt(parts[i], 10);
      if (!isNaN(n) && n > 0 && n < 2000) {
        seqNumber = n;
        break;
      }
    }
  }

  const padded = String(seqNumber).padStart(4, '0');
  return `${detsis}-${sdpKodu}-${padded}`;
}

/**
 * Şablon verisinden resmi EBYS/DETSIS evrak sayısını tek merkezden çözer.
 * Dosya tablosundan gelen `evrakSayisi` / `evrakNo` değerini (Z- önekini temizleyerek)
 * olduğu gibi korur; yalnızca boşsa `formatOfficialEvrakSayisi` ile üretir.
 */
export function resolveFormattedEvrakNo(data: Record<string, any> = {}): string {
  const rawEvrak = String(data.evrakSayisi || data.evrakNo || '').trim().replace(/^Z-/i, '');
  if (rawEvrak) {
    if (
      /^(?:E-)?\d+-\d+\.\d+-\d{4}\/\d+$/i.test(rawEvrak) ||
      (rawEvrak.startsWith('E-') && !rawEvrak.includes('/'))
    ) {
      return rawEvrak;
    }
  }
  return formatOfficialEvrakSayisi({
    evrakSayisi: rawEvrak || data.evrakSayisi,
    detsisNo: data.detsisNo,
    tur: data.tur ?? data.alimTuru,
    sayisi: data.sayisi ?? data.siraNo,
    teminNo: data.teminNo || data.dosyaNo || data.dosyaSayisi,
  });
}

/**
 * Resolves official document number in standard İhtiyaç Listesi format e.g. 0000000-934.01-0001
 */
export interface EvrakSayisiPrefetchedContext {
  kurumRow?: Record<string, any> | null
  kurumRowLoaded?: boolean
  kurumPrefetchCompleted?: boolean
  dosyaRow?: Record<string, any> | null
  birimById?: Map<number, Record<string, any>>
}

export async function resolveEvrakSayisi(
  activeDosyaId: number,
  queryExecutor: (sql: string, params: any[]) => Promise<any[]>,
  prefetched?: EvrakSayisiPrefetchedContext
): Promise<string> {
  try {
    let detsisNo = '';

    // 1. Fetch detsis_kodu from TANIM_Kurum
    try {
      let kurumRes: any[]
      if (prefetched?.kurumRow) {
        kurumRes = [prefetched.kurumRow]
      } else if (prefetched?.kurumRowLoaded) {
        // Daha önce filtresiz fallback sorgusu denenmiş ve satır bulunamamış.
        kurumRes = []
      } else {
        kurumRes = await queryExecutor('SELECT * FROM TANIM_Kurum LIMIT 1', [])
        if (prefetched && Array.isArray(kurumRes)) {
          const probeRow = kurumRes[0] || null
          if (probeRow) {
            prefetched.kurumRow = probeRow
            prefetched.kurumRowLoaded = true
          } else if (prefetched.kurumPrefetchCompleted) {
            prefetched.kurumRow = null
            prefetched.kurumRowLoaded = true
          }
        }
      }
      if (kurumRes?.[0]?.detsis_kodu) {
        detsisNo = String(kurumRes[0].detsis_kodu).trim();
      } else if (kurumRes?.[0]?.detsis_no) {
        detsisNo = String(kurumRes[0].detsis_no).trim();
      } else if (kurumRes?.[0]?.dtvt_kodu) {
        detsisNo = String(kurumRes[0].dtvt_kodu).trim();
      }
    } catch {}

    // 1.b Check birim detsis_kodu if dosya has birim_id
    if (!detsisNo && activeDosyaId) {
      try {
        const birimId = Number(prefetched?.dosyaRow?.birim_id)
        const birimRow =
          Number.isInteger(birimId) && birimId > 0
            ? prefetched?.birimById?.get(birimId)
            : undefined
        const hasPrefetchedBirimCodes = Boolean(
          birimRow &&
            (Object.prototype.hasOwnProperty.call(birimRow, 'detsis_kodu') ||
              Object.prototype.hasOwnProperty.call(birimRow, 'dtvt_kodu'))
        )

        if (hasPrefetchedBirimCodes && birimRow) {
          if (birimRow.detsis_kodu) {
            detsisNo = String(birimRow.detsis_kodu).trim()
          } else if (birimRow.dtvt_kodu) {
            detsisNo = String(birimRow.dtvt_kodu).trim()
          }
        } else {
          const bRes = await queryExecutor(
            `SELECT b.detsis_kodu, b.dtvt_kodu 
             FROM DATA_TeminDosyasi d 
             JOIN TANIM_Birim b ON d.birim_id = b.id 
             WHERE d.id = ? LIMIT 1`,
            [activeDosyaId]
          );
          if (bRes?.[0]?.detsis_kodu) {
            detsisNo = String(bRes[0].detsis_kodu).trim();
          } else if (bRes?.[0]?.dtvt_kodu) {
            detsisNo = String(bRes[0].dtvt_kodu).trim();
          }
        }
      } catch {}
    }

    // 2. Fallback to TANIM_Ayar / settings (detsisKodu / detsis_kodu)
    if (!detsisNo) {
      try {
        const ayarRes = await queryExecutor(
          "SELECT deger FROM TANIM_Ayar WHERE anahtar IN ('detsisKodu', 'detsis_kodu') LIMIT 1",
          []
        );
        if (ayarRes?.[0]?.deger) {
          detsisNo = String(ayarRes[0].deger).trim();
        }
      } catch {}
    }

    if (!detsisNo) {
      try {
        const setRes = await queryExecutor(
          "SELECT value FROM settings WHERE key IN ('detsisKodu', 'detsis_kodu') LIMIT 1",
          []
        );
        if (setRes?.[0]?.value) {
          detsisNo = String(setRes[0].value).trim();
        }
      } catch {}
    }

    if (!detsisNo) {
      detsisNo = '10234521';
    }

    // 3. Fetch dosya details
    const dosyaRes = prefetched?.dosyaRow
      ? [prefetched.dosyaRow]
      : await queryExecutor(
          'SELECT id, temin_no, evrak_sayisi, tur, butce_yili, dosya_acilis_tarihi, created_at FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1',
          [activeDosyaId]
        );

    const row = dosyaRes?.[0];

    const dosyaSayisi = String(row?.temin_no || '').trim();
    const rawTur = String(row?.tur || 'mal').toLowerCase();

    // Yıla göre sıra numarası hesaplama (Her yıl 0001'den başlar)
    const fileYear =
      row?.butce_yili ||
      (row?.dosya_acilis_tarihi ? new Date(row.dosya_acilis_tarihi).getFullYear() : null) ||
      (row?.created_at ? new Date(row.created_at).getFullYear() : null) ||
      new Date().getFullYear();

    let teminSeq: number | null = null;
    if (dosyaSayisi) {
      const parts = dosyaSayisi.split(/[/_ -]+/);
      for (let i = parts.length - 1; i >= 0; i--) {
        const num = parseInt(parts[i], 10);
        if (!isNaN(num) && num !== fileYear && num > 0 && num < 100000) {
          teminSeq = num;
          break;
        }
      }
    }

    // Eğer dosyada önceden girilmiş resmi formatta bir evrak sayısı varsa kontrol et
    const existingEvrak = String(row?.evrak_sayisi || '').replace(/^E-/i, '').trim();
    let existingSeq: number | null = null;
    if (existingEvrak) {
      const match = existingEvrak.match(/-(\d+)$/);
      if (match) {
        existingSeq = parseInt(match[1], 10);
      }
    }

    // Eğer dosyadaki evrak sayısı resmi formattaysa koru; resmi belgeye verilen sayı esastır
    const cleanedExistingEvrak = existingEvrak.replace(/^Z-/i, '').trim();
    const teminMatch = dosyaSayisi.match(/^(\d{4})\/(\d+)$/);
    if (cleanedExistingEvrak && /^(?:E-)?\d+-\d+\.\d+-\d{4}\/\d+$/i.test(cleanedExistingEvrak)) {
      if (!teminMatch) {
        return cleanedExistingEvrak;
      }
      const normalizedTeminSuffix = `${teminMatch[1]}/${parseInt(teminMatch[2], 10)}`;
      const existingSuffixMatch = cleanedExistingEvrak.match(/-(\d{4}\/\d+)$/);
      if (existingSuffixMatch && existingSuffixMatch[1] === normalizedTeminSuffix) {
        return cleanedExistingEvrak;
      }
    }
    if (cleanedExistingEvrak && !cleanedExistingEvrak.includes('/') && /^\d+-\d+\.\d+-\d+$/.test(cleanedExistingEvrak)) {
      return cleanedExistingEvrak;
    }

    // SDP Standart Dosya Planı Kodu: 934.01 (Mal Alımı), 934.02 (Hizmet/Danışmanlık), 934.03 (Yapım İşi)
    let sdpAltKodu = '01';
    if (rawTur.includes('hizmet') || rawTur.includes('danismanlik')) {
      sdpAltKodu = '02';
    } else if (rawTur.includes('yapim')) {
      sdpAltKodu = '03';
    } else {
      sdpAltKodu = '01';
    }
    const sdpKodu = `934.${sdpAltKodu}`;

    // Dosyanın temin_no değeri (örn. 2025/1) varsa resmi sayı doğrudan bununla hizalanır
    if (teminMatch) {
      return `${detsisNo}-${sdpKodu}-${teminMatch[1]}/${parseInt(teminMatch[2], 10)}`;
    }

    let seqNumber: number | null = teminSeq;

    // Eğer temin_no içinden yıl sırası çıkarılamadıysa, o yılın dosyaları arasındaki sırasını bul
    if (!seqNumber || seqNumber <= 0) {
      try {
        const countRes = await queryExecutor(
          `SELECT COUNT(*) as cnt FROM DATA_TeminDosyasi 
           WHERE (coalesce(butce_yili, strftime('%Y', coalesce(dosya_acilis_tarihi, created_at))) = ? 
                  OR temin_no LIKE ?) 
             AND id <= ? AND (is_deleted IS NULL OR is_deleted = 0)`,
          [fileYear, `%${fileYear}%`, activeDosyaId]
        );
        if (countRes?.[0]?.cnt && countRes[0].cnt > 0) {
          seqNumber = countRes[0].cnt;
        }
      } catch {}
    }

    if (!seqNumber || seqNumber <= 0) {
      seqNumber = 1;
    }

    const paddedSayi = String(seqNumber).padStart(4, '0');
    return `${detsisNo}-${sdpKodu}-${paddedSayi}`;
  } catch (err) {
    return '10234521-934.01-0001';
  }
}
