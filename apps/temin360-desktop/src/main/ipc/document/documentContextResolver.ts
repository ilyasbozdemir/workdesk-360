import { decryptQueryResultRow, decryptQueryResultRows } from "@dt/database";
import { workspaceKeyring } from "../../security/workspaceKeyring";
import {
  cleanPersonelName,
  InstitutionalHeaderProvider,
  isMemberVisibleInDocument,
  resolveCommissionCategory,
  resolveTemplateKey,
} from "@temin360/document-templates";
import {
  formatTurkishDate,
  getIpcKurumBizimText,
  getIpcKurumIhtiyacYeri,
} from "./documentUtils";
import { generateOnayEvrakSayisi } from "./evrakSayisiGenerator";

export function resolveDocumentPayload(
  rawDb: any,
  payload: { dosyaId?: number; documentId?: string },
): { success: boolean; data?: any; error?: string } {
  try {
    if (!rawDb || typeof rawDb.prepare !== "function") {
      return {
        success: false,
        error: "Geçersiz veya kapalı veritabanı bağlantısı",
      };
    }
    const activeKeys = workspaceKeyring.getActiveKeys();
    const db = activeKeys
      ? {
          prepare(sql: string) {
            const stmt = rawDb.prepare(sql);
            return {
              all: (...params: any[]) =>
                decryptQueryResultRows(stmt.all(...params), activeKeys),
              get: (...params: any[]) => {
                const row = stmt.get(...params);
                return row ? decryptQueryResultRow(row, activeKeys) : row;
              },
              run: (...params: any[]) => stmt.run(...params),
            };
          },
        }
      : rawDb;
    const dosyaId = Number(payload?.dosyaId || 0);
    const documentId = payload?.documentId || "";

    // 1. Fetch active personnel list
    const personelListesi = db
      .prepare(
        "SELECT id, ad_soyad, COALESCE(NULLIF(unvan, ''), NULLIF(gorev, ''), '') AS unvan, gorev, telefon, eposta, birim, birim_id, sicil_no, aktif_mi FROM TANIM_Personel WHERE COALESCE(aktif_mi, 1) = 1 OR aktif_mi = '1' OR aktif_mi = 'true' OR aktif_mi IS NULL ORDER BY ad_soyad ASC",
      )
      .all();

    // 1.1 Fetch active units list
    const birimListesi = db
      .prepare(
        "SELECT id, ad, birim_adi, kisa_ad, sunum_makami, antet_ek_satir, ihtiyac_yeri_eki, harcama_yetkilisi_id, harcama_yetkilisi_unvan, gerceklestirme_gorevlisi_id, gerceklestirme_gorevlisi_unvan, ilgili_personel_id, aktif_mi FROM TANIM_Birim WHERE COALESCE(aktif_mi, 1) = 1 ORDER BY birim_adi ASC",
      )
      .all();

    // 2. Fetch institution and app settings
    const settingsMap: Record<string, string> = {};
    try {
      const settingsRows = db.prepare("SELECT key, value FROM settings").all();
      settingsRows.forEach((r: any) => {
        if (r.key) settingsMap[r.key] = r.value;
      });
    } catch {}

    const activeId = Number(settingsMap.activeKurumId || 1);
    const kurum =
      db.prepare("SELECT * FROM TANIM_Kurum WHERE id = ?").get(activeId) ||
      db.prepare(
        "SELECT * FROM TANIM_Kurum WHERE is_deleted = 0 OR is_deleted IS NULL ORDER BY id ASC LIMIT 1",
      )
        .get() ||
      db.prepare("SELECT * FROM TANIM_Kurum ORDER BY id ASC LIMIT 1").get() ||
      {};

    const solLogo = (kurum as any)?.logo_sol ||
      (kurum as any)?.logo_kurum ||
      (kurum as any)?.logo_url ||
      settingsMap.logoLeft ||
      settingsMap.institutionLogo ||
      null;
    const sagLogo = (kurum as any)?.logo_sag || settingsMap.logoRight || null;

    // 3. Fetch file details with Purchasing Unit (TANIM_Birim) antet data
    const dosya = dosyaId
      ? db
        .prepare(
          `SELECT d.*, 
                  b.antet_ek_satir as birim_antet_ek_satir, 
                  b.birim_adi as birim_tablo_adi,
                  b.harcama_kodu as harcama_birim_kodu,
                  b.muhasebe_kodu,
                  b.detsis_kodu
           FROM DATA_TeminDosyasi d 
           LEFT JOIN TANIM_Birim b ON d.birim_id = b.id 
           WHERE d.id = ?`,
        )
        .get(dosyaId) || {}
      : {};

    // 4. Fetch items
    const items = dosyaId
      ? db
        .prepare(
          "SELECT id, kalem_adi, aciklama, birim, miktar, tasinir_kodu, kdv_orani FROM DATA_TeminKalem WHERE temin_dosya_id = ? ORDER BY id ASC",
        )
        .all(dosyaId)
      : [];

    // 5. Fetch invited firms
    let fileFirms: any[] = [];
    if (dosyaId) {
      fileFirms = db
        .prepare(
          `
      SELECT 
        df.id as temin_firma_id,
        COALESCE(f.id, df.firma_id, df.id) as id,
        COALESCE(NULLIF(df.unvan, ''), NULLIF(f.unvan, ''), 'İstekli Firma') as unvan,
        COALESCE(NULLIF(df.ilgili_kisi, ''), NULLIF(f.ilgili_adi, '')) as yetkili_ad_soyad,
        COALESCE(NULLIF(f.telefon, ''), NULLIF(df.telefon, '')) as telefon,
        COALESCE(NULLIF(f.email, ''), NULLIF(df.email, '')) as eposta
      FROM DATA_TeminFirma df
      LEFT JOIN TANIM_Firma f ON df.firma_id = f.id
      WHERE df.temin_dosya_id = ?
      ORDER BY df.id ASC
    `,
        )
        .all(dosyaId);
    }

    // 6. Fetch global firms for fallback/selection
    const globalFirms = db
      .prepare(
        "SELECT id, unvan, ilgili_adi as yetkili_ad_soyad, telefon, email as eposta FROM TANIM_Firma WHERE aktif_mi = 1 AND unvan IS NOT NULL AND unvan != '' ORDER BY unvan ASC",
      )
      .all();

    // 7. Fetch bids
    const bids = dosyaId
      ? db
        .prepare(
          "SELECT temin_kalem_id, temin_firma_id, birim_fiyat FROM DATA_TeminKalemTeklif WHERE temin_dosya_id = ?",
        )
        .all(dosyaId)
      : [];

    // 8. Fetch commissions
    let komisyonlar = dosyaId
      ? db
        .prepare(
          `
    SELECT tk.*, 
           COALESCE(NULLIF(tk.ad_soyad, ''), NULLIF(p.ad_soyad, ''), '') as resolved_ad_soyad,
           CASE 
             WHEN tk.unvan IS NOT NULL 
              AND LOWER(TRIM(tk.unvan)) NOT IN (
                'komisyon başkanı', 'komisyon baskani', 'başkan', 'baskan', 
                'üye', 'uye', 'yedek üye', 'yedek uye', 'komisyon üyesi', 'komisyon uyesi',
                'fiyat araştırma görevlisi', 'fiyat arastirma gorevlisi',
                'muayene kabul başkanı', 'muayene kabul baskani',
                'muayene ve kabul komisyon başkanı', 'muayene ve kabul komisyon baskani',
                'muayene komisyon başkanı', 'muayene komisyon baskani',
                'asil üye', 'asil uye',
                'Üye', 'Uye', 'ÜYE', 'Başkan', 'Baskan', 'BAŞKAN',
                'Komisyon Başkanı', 'Komisyon Baskani', 'KOMİSYON BAŞKANI',
                'Yedek Üye', 'Yedek Uye', 'Komisyon Üyesi', 'Komisyon Uyesi',
                'Asil Üye', 'Asil Uye', 'Fiyat Araştırma Görevlisi', 'Muayene Kabul Başkanı'
              )
             THEN tk.unvan
             ELSE COALESCE(NULLIF(p.unvan, ''), NULLIF(tk.unvan, ''), '')
           END as resolved_unvan,
           COALESCE(k.ad, '') as komisyon_turu_adi
    FROM DATA_TeminKomisyon tk
    LEFT JOIN TANIM_Personel p ON (
      (tk.personel_id IS NOT NULL AND tk.personel_id > 0 AND tk.personel_id = p.id)
      OR
      ((tk.personel_id IS NULL OR tk.personel_id = 0) AND LOWER(TRIM(tk.ad_soyad)) = LOWER(TRIM(p.ad_soyad)))
    )
    LEFT JOIN TANIM_Komisyon k ON tk.komisyon_id = k.id
    WHERE tk.temin_dosya_id = ?
  `,
        )
        .all(dosyaId)
      : [];

    if (!Array.isArray(komisyonlar)) {
      komisyonlar = [];
    }

    // 9. Fetch saved snapshot if exists
    let savedSnapshot: any = null;
    if (dosyaId && documentId) {
      const cleanDocId = String(documentId)
        .replace(/\.html$/i, "")
        .trim();
      const canonicalKey = resolveTemplateKey(cleanDocId) || cleanDocId;
      const hyphenKey = canonicalKey.replace(/_/g, "-");
      const underscoreKey = canonicalKey.replace(/-/g, "_");
      const candidateKeys = Array.from(
        new Set([
          cleanDocId,
          canonicalKey,
          hyphenKey,
          underscoreKey,
          `${cleanDocId}.html`,
          `${canonicalKey}.html`,
          `${hyphenKey}.html`,
          `${underscoreKey}.html`,
        ]),
      );
      try {
        const placeholders = candidateKeys.map(() => "?").join(", ");
        const snapRow = db
          .prepare(
            `
        SELECT veri_json FROM DATA_TeminBelgeSnapshot 
        WHERE dosya_id = ? AND is_deleted = 0 AND (
          sablon_kodu IN (${placeholders})
          OR sablon_id IN (SELECT id FROM TANIM_Sablon WHERE dosya_adi IN (${placeholders}))
        )
        ORDER BY updated_at DESC, id DESC LIMIT 1
      `,
          )
          .get(dosyaId, ...candidateKeys, ...candidateKeys) as any;
        if (snapRow?.veri_json) {
          savedSnapshot = JSON.parse(snapRow.veri_json);
        }
      } catch (err) {
        console.error("[Document IPC] savedSnapshot fetch error:", err);
      }
    }

    // Calculate firm totals & winner
    fileFirms.forEach((firm: any) => {
      let total = 0;
      items.forEach((item: any) => {
        const bid = bids.find(
          (b: any) =>
            b.temin_kalem_id === item.id &&
            (b.temin_firma_id === firm.temin_firma_id ||
              b.temin_firma_id === firm.id),
        );
        if (bid && bid.birim_fiyat > 0) {
          total += bid.birim_fiyat * (item.miktar || 0);
        }
      });
      firm.total = total;
    });

    const nonZeroTotals = fileFirms.filter((f) => f.total > 0);
    const lowestTotal = nonZeroTotals.length > 0
      ? Math.min(...nonZeroTotals.map((f) => f.total))
      : 0;

    fileFirms.forEach((f) => {
      if (f.total > 0 && f.total === lowestTotal) {
        f.isWinner = true;
        const formattedTotal = f.total.toLocaleString("tr-TR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
        f.label = `🏆 ${f.unvan} (${formattedTotal} TL - En Düşük Teklif)`;
      } else if (f.total > 0) {
        const formattedTotal = f.total.toLocaleString("tr-TR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
        f.label = `🏢 ${f.unvan} (${formattedTotal} TL)`;
      } else {
        f.label = `🏢 ${f.unvan}`;
      }
    });

    const winnerFirmaId = (dosya as any)?.firma_id;
    if (winnerFirmaId) {
      fileFirms.forEach((f) => {
        if (
          f.id === winnerFirmaId ||
          f.temin_firma_id === winnerFirmaId ||
          f.firma_id === winnerFirmaId
        ) {
          f.isWinner = true;
          const formattedTotal = f.total > 0
            ? f.total.toLocaleString("tr-TR", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })
            : "";
          f.label = formattedTotal
            ? `🏆 ${f.unvan} (${formattedTotal} TL - Kazanan Firma)`
            : `🏆 ${f.unvan} (Kazanan Firma)`;
        } else {
          f.isWinner = false;
        }
      });
    }

    fileFirms.sort((a, b) => (b.isWinner ? 1 : 0) - (a.isWinner ? 1 : 0));

    const combinedFirms = [...fileFirms];
    globalFirms.forEach((g: any) => {
      if (
        g.unvan &&
        !combinedFirms.some(
          (f: any) =>
            f.unvan &&
            String(f.unvan).trim().toLowerCase() ===
              String(g.unvan).trim().toLowerCase(),
        )
      ) {
        combinedFirms.push(g);
      }
    });

    const winnerFirm = fileFirms.find((f: any) => f.isWinner) || fileFirms[0] ||
      combinedFirms[0] || {};

    const ihtiyacKalemleri = items.map((kalem: any, idx: number) => {
      const miktarNum = Number(kalem.miktar || 0);
      let minPrice = Infinity;
      let bestFirmName = "";

      const teklifler = fileFirms.map((firm: any) => {
        const bid = bids.find(
          (b: any) =>
            b.temin_kalem_id === kalem.id &&
            (b.temin_firma_id === firm.temin_firma_id ||
              b.temin_firma_id === firm.id),
        );
        const priceNum = bid ? Number(bid.birim_fiyat || 0) : 0;
        if (priceNum > 0 && priceNum < minPrice) {
          minPrice = priceNum;
          bestFirmName = firm.unvan || "";
        }
        const formattedPrice = priceNum > 0
          ? priceNum.toLocaleString("tr-TR", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })
          : "";
        const itemTotalNum = priceNum * miktarNum;
        const formattedTutar = itemTotalNum > 0
          ? itemTotalNum.toLocaleString("tr-TR", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })
          : "";

        return {
          firmaId: firm.id,
          firmaUnvan: firm.unvan,
          birimFiyat: priceNum,
          fiyat: formattedPrice,
          tutar: formattedTutar,
        };
      });

      const validMinPrice = minPrice !== Infinity ? minPrice : 0;
      const itemCostNum = validMinPrice * miktarNum;

      return {
        ...kalem,
        siraNo: idx + 1,
        malzemeAdi: kalem.kalem_adi || "",
        ozelligi: kalem.aciklama || "",
        birimi: kalem.birim || "",
        miktar: miktarNum,
        enUygunFirmaAdi: bestFirmName,
        enDusukFiyat: validMinPrice > 0
          ? validMinPrice.toLocaleString("tr-TR", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })
          : "-",
        toplamBedel: itemCostNum > 0
          ? itemCostNum.toLocaleString("tr-TR", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })
          : "-",
        firmaTeklifleri: teklifler,
        firmaTeklifleriDetay: teklifler,
      };
    });

    const firmaTotals = fileFirms.map((firm: any) => ({
      firmaId: firm.id,
      unvan: firm.unvan,
      toplam: firm.total > 0
        ? firm.total.toLocaleString("tr-TR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
        : "0,00",
    }));

    let grandTotalNum = 0;
    if (winnerFirm && winnerFirm.total > 0) {
      grandTotalNum = winnerFirm.total;
    } else {
      grandTotalNum = ihtiyacKalemleri.reduce((sum: number, k: any) => {
        const raw = String(k.toplamBedel).replace(/\./g, "").replace(/,/g, ".");
        const n = parseFloat(raw);
        return sum + (isNaN(n) ? 0 : n);
      }, 0);
    }

    const formattedGrandTotal = grandTotalNum > 0
      ? grandTotalNum.toLocaleString("tr-TR", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
      : "0,00";

    const baseAntetLines = InstitutionalHeaderProvider.parseKurumBaseAntetLines(
      kurum,
      settingsMap.institutionName || "",
    );

    const effectiveBirim = (
      (dosya as any)?.birim ||
      (dosya as any)?.birim_tablo_adi ||
      (dosya as any)?.birim_adi ||
      (dosya as any)?.harcama_birimi ||
      (birimListesi as any[]).find((b: any) =>
        b.id === (dosya as any)?.birim_id
      )?.birim_adi ||
      (birimListesi as any[]).find((b: any) =>
        b.id === (dosya as any)?.birim_id
      )?.ad ||
      ""
    ).trim();

    const birimAntet = (
      (dosya as any)?.antet_ek_satir ||
      (dosya as any)?.birim_antet_ek_satir ||
      (birimListesi as any[]).find((b: any) =>
        b.id === (dosya as any)?.birim_id
      )?.antet_ek_satir ||
      (birimListesi as any[]).find((b: any) =>
        b.id === (dosya as any)?.birim_id
      )?.birim_adi ||
      effectiveBirim ||
      settingsMap.spendingUnit ||
      ""
    ).trim();

    const antetSatirlari = birimAntet
      ? InstitutionalHeaderProvider.composeBirimAntetLines(
        baseAntetLines,
        birimAntet,
        (dosya as any)?.antet_ek_satir,
      )
      : baseAntetLines;

    const kurumAdi = (kurum as any)?.kurum_adi ||
      (kurum as any)?.ad ||
      settingsMap.institutionName ||
      "";
    const harcamaBirimi = (dosya as any)?.harcama_birimi ||
      effectiveBirim ||
      birimAntet ||
      settingsMap.spendingUnit ||
      (dosya as any)?.konu ||
      "HARCAMA BİRİMİ";

    const hazirlayanPersonel = (personelListesi as any[]).find(
      (p: any) => p.id === (dosya as any)?.hazirlayan_personel_id,
    );
    const talepEdenPersonel = (personelListesi as any[]).find(
      (p: any) => p.id === (dosya as any)?.talep_eden_personel_id,
    );
    const onaylayanPersonel = (personelListesi as any[]).find(
      (p: any) => p.id === (dosya as any)?.onay_personel_id,
    );

    const ipcKurumBizim = getIpcKurumBizimText(kurum);
    const ipcIhtiyacYeri = (dosya as any)?.ihtiyac_yeri ||
      (dosya as any)?.ihtiyac_yeri_eki ||
      getIpcKurumIhtiyacYeri(kurum);

    let parsedPref: any = {};
    if (savedSnapshot) {
      try {
        parsedPref = typeof savedSnapshot === "string"
          ? JSON.parse(savedSnapshot)
          : savedSnapshot;
      } catch {}
    }

    const firstTutanak = Array.isArray(parsedPref?.kabulTutanaklari) &&
        parsedPref.kabulTutanaklari.length > 0
      ? parsedPref.kabulTutanaklari[0]
      : null;

    const resolvedFaturaNo = (dosya as any)?.fatura_no ||
      firstTutanak?.faturaNo || "";
    const rawFaturaTarihi = (dosya as any)?.fatura_tarihi ||
      firstTutanak?.faturaTarihi || "";
    const resolvedFaturaTarihi = rawFaturaTarihi
      ? formatTurkishDate(rawFaturaTarihi)
      : "";
    const resolvedIrsaliyeNo = firstTutanak?.irsaliyeNo || "";
    const rawIrsaliyeTarihi = firstTutanak?.irsaliyeTarihi || "";
    const resolvedIrsaliyeTarihi = rawIrsaliyeTarihi
      ? formatTurkishDate(rawIrsaliyeTarihi)
      : "";
    const resolvedTutanakNo = firstTutanak?.tutanakNo ||
      (dosya as any)?.temin_no || "";
    const rawTutanakTarihi = firstTutanak?.tutanakTarihi ||
      (dosya as any)?.teslim_tarihi ||
      (dosya as any)?.temin_tarihi ||
      "";
    const resolvedTutanakTarihi = rawTutanakTarihi
      ? formatTurkishDate(rawTutanakTarihi)
      : "";

    // Birim eşleştirme (DETSİS kodu ve Harcama Yetkilisi için)
    const matchedBirimRow = (birimListesi as any[]).find(
      (b: any) => b.id === (dosya as any)?.birim_id,
    );

    // Resolve official EBYS / E-DETSİS evrakSayisi format ([Belge_Turu]-[DETSIS_NO]-[SDP_KODU]-[YIL]/[SIRA_NO])
    const detsisNo = String(
      matchedBirimRow?.detsis_kodu ||
        (dosya as any)?.detsis_kodu ||
        (kurum as any)?.detsis_kodu ||
        (kurum as any)?.detsis_no ||
        (kurum as any)?.dtvt_kodu ||
        settingsMap.detsisKodu ||
        settingsMap.detsis_kodu ||
        "56383307",
    ).trim();

    const rawButceYili = Number((dosya as any)?.butce_yili);
    const acilisTarihiStr = String(
      (dosya as any)?.dosya_acilis_tarihi || (dosya as any)?.temin_tarihi || "",
    );
    const parsedDateYear = acilisTarihiStr
      ? new Date(acilisTarihiStr).getFullYear()
      : NaN;
    const activeYear =
      Number.isInteger(rawButceYili) && rawButceYili >= 2000 && rawButceYili <= 2100
        ? rawButceYili
        : Number.isInteger(parsedDateYear) && parsedDateYear >= 2000 && parsedDateYear <= 2100
          ? parsedDateYear
          : new Date().getFullYear();
    let existingEvrakForYear: Array<string | null> = [];
    try {
      const yearRows = db
        .prepare(
          `SELECT evrak_sayisi FROM DATA_TeminDosyasi
           WHERE (is_deleted IS NULL OR is_deleted = 0)
             AND (
               butce_yili = ?
               OR evrak_sayisi LIKE ?
               OR strftime('%Y', coalesce(dosya_acilis_tarihi, created_at)) = ?
             )`,
        )
        .all(activeYear, `%-${activeYear}/%`, String(activeYear)) as Array<{
          evrak_sayisi?: string | null;
        }>;
      existingEvrakForYear = yearRows.map((r) => r.evrak_sayisi ?? null);
    } catch {}

    const generatedEvrakSayisi = generateOnayEvrakSayisi({
      belgeTuru:
        settingsMap.belgeTuru ||
        settingsMap.evrakBelgeTuru ||
        (kurum as any)?.belge_turu ||
        "Z",
      detsisNo,
      alimTuru: (dosya as any)?.tur,
      activeYear,
      teminNo: (dosya as any)?.temin_no,
      existingEvrakSayilariForYear: existingEvrakForYear,
      currentDosyaEvrakSayisi: (dosya as any)?.evrak_sayisi,
    });

    // READ-PATH SÖZLEŞMESİ: Bu fonksiyon salt-okunur bir çözümleyicidir; veritabanına
    // UPDATE/INSERT/DELETE yapmaz. Mevcut resmi evrak sayısı (A formatı, B formatı veya
    // kullanıcı girişi) esastır ve korunur. Sayı yalnızca boşsa veya eski otomatik
    // "yyyy/n" kopyasıysa üretilir. Kalıcı yazma write-path'lerde yapılır
    // (workspaceStore dosya aktivasyonu, saveDocumentToDb → db:transaction).
    const existingEvrak = String((dosya as any)?.evrak_sayisi || "").trim();
    const isLegacyTeminCopy = /^\d{4}\/\d+$/.test(existingEvrak);
    const teminNoMatch = String((dosya as any)?.temin_no || "").trim().match(/^(\d{4})\/(\d+)$/);
    const existingAutoMatch = existingEvrak.match(/^(?:[EZ]-)?\d+-\d+\.\d+-(\d{4}\/\d+)$/i);
    const isMismatchedAutoEvrak = Boolean(
      teminNoMatch &&
        existingAutoMatch &&
        existingAutoMatch[1] !== `${teminNoMatch[1]}/${parseInt(teminNoMatch[2], 10)}`,
    );
    const resolvedEvrakSayisi =
      !existingEvrak || isLegacyTeminCopy || isMismatchedAutoEvrak
        ? generatedEvrakSayisi
        : existingEvrak;

    // Kurum Varsayılan Harcama Yetkilisi
    const kurumHarcamaRaw = (
      (kurum as any)?.harcama_yetkilisi ||
      settingsMap.harcamaYetkilisi ||
      ""
    ).trim();
    let parsedKurumHarcamaAdi = "";
    let parsedKurumHarcamaUnvan = "";
    if (kurumHarcamaRaw) {
      if (kurumHarcamaRaw.includes(" - ")) {
        const [n, ...u] = kurumHarcamaRaw.split(" - ");
        parsedKurumHarcamaAdi = cleanPersonelName(n.trim());
        parsedKurumHarcamaUnvan = u.join(" - ").trim();
      } else if (kurumHarcamaRaw.includes(" / ")) {
        const [n, ...u] = kurumHarcamaRaw.split(" / ");
        parsedKurumHarcamaAdi = cleanPersonelName(n.trim());
        parsedKurumHarcamaUnvan = u.join(" / ").trim();
      } else {
        parsedKurumHarcamaAdi = cleanPersonelName(kurumHarcamaRaw);
        parsedKurumHarcamaUnvan = (kurum as any)?.baskan_unvani ||
          settingsMap.baskanUnvani || "Harcama Yetkilisi";
      }
    }

    // Birim Harcama Yetkilisi
    const birimHarcamaPersonel = matchedBirimRow?.harcama_yetkilisi_id
      ? (personelListesi as any[]).find(
        (p: any) => p.id === matchedBirimRow.harcama_yetkilisi_id,
      )
      : null;
    const birimHarcamaAdi = cleanPersonelName(
      birimHarcamaPersonel?.ad_soyad || "",
    );
    const birimHarcamaUnvan = matchedBirimRow?.harcama_yetkilisi_unvan ||
      birimHarcamaPersonel?.unvan ||
      "Harcama Yetkilisi";

    // Antette birim satırı var mı yoksa sadece Kurum anteti mi?
    const isKurumLevelOnlyAntet = antetSatirlari.length <= 2 ||
      (dosya as any)?.antet_birim_gosterilsin === 0 ||
      (dosya as any)?.antet_birim_gosterilsin === "0";

    const effectiveHarcamaYetkilisiAdi =
      cleanPersonelName(onaylayanPersonel?.ad_soyad) ||
      (isKurumLevelOnlyAntet
        ? (parsedKurumHarcamaAdi || birimHarcamaAdi)
        : (birimHarcamaAdi || parsedKurumHarcamaAdi)) ||
      parsedKurumHarcamaAdi ||
      "";

    const effectiveHarcamaYetkilisiUnvan = onaylayanPersonel?.unvan ||
      (isKurumLevelOnlyAntet
        ? (parsedKurumHarcamaUnvan || birimHarcamaUnvan)
        : (birimHarcamaUnvan || parsedKurumHarcamaUnvan)) ||
      parsedKurumHarcamaUnvan ||
      "Harcama Yetkilisi";

    const resolvedContext = {
      faturaNo: resolvedFaturaNo,
      fatura_no: resolvedFaturaNo,
      faturaTarihi: resolvedFaturaTarihi,
      fatura_tarihi: resolvedFaturaTarihi,
      irsaliyeNo: resolvedIrsaliyeNo,
      irsaliye_no: resolvedIrsaliyeNo,
      irsaliyeTarihi: resolvedIrsaliyeTarihi,
      irsaliye_tarihi: resolvedIrsaliyeTarihi,
      tutanakNo: resolvedTutanakNo,
      tutanak_no: resolvedTutanakNo,
      tutanakTarihi: resolvedTutanakTarihi,
      tutanak_tarihi: resolvedTutanakTarihi,
      kabulTarihi: resolvedTutanakTarihi,
      kabul_tarihi: resolvedTutanakTarihi,
      tutanakNotu: firstTutanak?.notlar || "",
      tutanak_notu: firstTutanak?.notlar || "",
      kurumAdi,
      harcamaBirimi,
      harcama_birimi: harcamaBirimi,
      birim: effectiveBirim || birimAntet,
      birimAdi: effectiveBirim || birimAntet,
      birim_adi: effectiveBirim || birimAntet,
      talepEdenBirim: (dosya as any)?.ihtiyac_yeri || effectiveBirim ||
        birimAntet,
      ihalesiYapilacakBirim: effectiveBirim || birimAntet,
      mudurluk: effectiveBirim || harcamaBirimi,
      kurumumuz: ipcKurumBizim,
      altKurumBizim: ipcKurumBizim,
      ihtiyacYeri: ipcIhtiyacYeri,
      birimAnteti: birimAntet,
      antetEkSatir: (dosya as any)?.antet_ek_satir ||
        (dosya as any)?.birim_antet_ek_satir || birimAntet,
      sunulacakMakamAdi: (() => {
        const secim = (kurum as any)?.sunulacak_makam_secimi || "makam";
        const customMakam = (kurum as any)?.makam_adi_custom || "";
        const kurumMakamAdi = (kurum as any)?.makam_adi || "";
        const kurumKurumAdi = (kurum as any)?.sunulacak_kurum_adi || kurumAdi ||
          "";
        const effectiveKurumMakam = secim === "kurum"
          ? (kurumKurumAdi || kurumMakamAdi || "")
          : (customMakam ||
            (kurumMakamAdi &&
                kurumMakamAdi.toLowerCase() !== kurumKurumAdi.toLowerCase()
              ? kurumMakamAdi
              : "") ||
            (kurumKurumAdi ? `${kurumKurumAdi} MAKAMINA` : ""));
        const dosyaMakam = (dosya as any)?.sunulacak_makam
          ? String((dosya as any).sunulacak_makam).trim()
          : "";
        const isBare = !dosyaMakam || dosyaMakam === kurumAdi ||
          dosyaMakam === kurumKurumAdi ||
          !dosyaMakam.toUpperCase().includes("MAKAM");
        if (secim === "makam" && isBare && effectiveKurumMakam) {
          return effectiveKurumMakam;
        }
        return dosyaMakam ||
          effectiveKurumMakam ||
          (birimListesi as any[]).find((b: any) =>
            b.id === (dosya as any)?.birim_id
          )?.sunum_makami ||
          (birimListesi as any[]).find((b: any) =>
            b.id === (dosya as any)?.birim_id
          )?.birim_adi ||
          "STRATEJİ GELİŞTİRME DAİRE BAŞKANLIĞINA";
      })(),
      sunulacakMakam: (() => {
        const secim = (kurum as any)?.sunulacak_makam_secimi || "makam";
        const customMakam = (kurum as any)?.makam_adi_custom || "";
        const kurumMakamAdi = (kurum as any)?.makam_adi || "";
        const kurumKurumAdi = (kurum as any)?.sunulacak_kurum_adi || kurumAdi ||
          "";
        const effectiveKurumMakam = secim === "kurum"
          ? (kurumKurumAdi || kurumMakamAdi || "")
          : (customMakam ||
            (kurumMakamAdi &&
                kurumMakamAdi.toLowerCase() !== kurumKurumAdi.toLowerCase()
              ? kurumMakamAdi
              : "") ||
            (kurumKurumAdi ? `${kurumKurumAdi} MAKAMINA` : ""));
        const dosyaMakam = (dosya as any)?.sunulacak_makam
          ? String((dosya as any).sunulacak_makam).trim()
          : "";
        const isBare = !dosyaMakam || dosyaMakam === kurumAdi ||
          dosyaMakam === kurumKurumAdi ||
          !dosyaMakam.toUpperCase().includes("MAKAM");
        if (secim === "makam" && isBare && effectiveKurumMakam) {
          return effectiveKurumMakam;
        }
        return dosyaMakam ||
          effectiveKurumMakam ||
          (birimListesi as any[]).find((b: any) =>
            b.id === (dosya as any)?.birim_id
          )?.sunum_makami ||
          (birimListesi as any[]).find((b: any) =>
            b.id === (dosya as any)?.birim_id
          )?.birim_adi ||
          "STRATEJİ GELİŞTİRME DAİRE BAŞKANLIĞINA";
      })(),
      sunulacak_makam: (() => {
        const secim = (kurum as any)?.sunulacak_makam_secimi || "makam";
        const customMakam = (kurum as any)?.makam_adi_custom || "";
        const kurumMakamAdi = (kurum as any)?.makam_adi || "";
        const kurumKurumAdi = (kurum as any)?.sunulacak_kurum_adi || kurumAdi ||
          "";
        const effectiveKurumMakam = secim === "kurum"
          ? (kurumKurumAdi || kurumMakamAdi || "")
          : (customMakam ||
            (kurumMakamAdi &&
                kurumMakamAdi.toLowerCase() !== kurumKurumAdi.toLowerCase()
              ? kurumMakamAdi
              : "") ||
            (kurumKurumAdi ? `${kurumKurumAdi} MAKAMINA` : ""));
        const dosyaMakam = (dosya as any)?.sunulacak_makam
          ? String((dosya as any).sunulacak_makam).trim()
          : "";
        const isBare = !dosyaMakam || dosyaMakam === kurumAdi ||
          dosyaMakam === kurumKurumAdi ||
          !dosyaMakam.toUpperCase().includes("MAKAM");
        if (secim === "makam" && isBare && effectiveKurumMakam) {
          return effectiveKurumMakam;
        }
        return dosyaMakam ||
          effectiveKurumMakam ||
          (birimListesi as any[]).find((b: any) =>
            b.id === (dosya as any)?.birim_id
          )?.sunum_makami ||
          (birimListesi as any[]).find((b: any) =>
            b.id === (dosya as any)?.birim_id
          )?.birim_adi ||
          "STRATEJİ GELİŞTİRME DAİRE BAŞKANLIĞINA";
      })(),
      eButce: (dosya as any)?.e_butce || (kurum as any)?.ebutce_kodu ||
        settingsMap.eButceKodu || "",
      e_butce: (dosya as any)?.e_butce || (kurum as any)?.ebutce_kodu ||
        settingsMap.eButceKodu || "",
      say2000i: (dosya as any)?.say2000i || (kurum as any)?.say2000i_kodu ||
        settingsMap.say2000iKodu || "",
      fonksiyonelKod: (dosya as any)?.fonksiyonel_kod ||
        (kurum as any)?.fonksiyonel_kod ||
        settingsMap.fonksiyonelKod ||
        "",
      fonksiyonel_kod: (dosya as any)?.fonksiyonel_kod ||
        (kurum as any)?.fonksiyonel_kod ||
        settingsMap.fonksiyonelKod ||
        "",
      muhasebeBirimi: (dosya as any)?.muhasebe_birimi ||
        (kurum as any)?.muhasebe_birim_adi ||
        settingsMap.muhasebeBirimAdi ||
        "",
      muhasebe_birimi: (dosya as any)?.muhasebe_birimi ||
        (kurum as any)?.muhasebe_birim_adi ||
        settingsMap.muhasebeBirimAdi ||
        "",
      finansmanKodu: (dosya as any)?.finansman_kodu ||
        (kurum as any)?.finansman_kodu ||
        settingsMap.finansmanKodu ||
        "5",
      finansman_kodu: (dosya as any)?.finansman_kodu ||
        (kurum as any)?.finansman_kodu ||
        settingsMap.finansmanKodu ||
        "5",
      ekonomikKod: (dosya as any)?.ekonomik_kod || "",
      ekonomik_kod: (dosya as any)?.ekonomik_kod || "",
      ekapNo: (dosya as any)?.ekap_no || "",
      ekap_no: (dosya as any)?.ekap_no || "",
      projeAdi: (dosya as any)?.proje_adi || "",
      proje_adi: (dosya as any)?.proje_adi || "",
      antetSatirlari,
      hazirlayanPersonelAdi: cleanPersonelName(hazirlayanPersonel?.ad_soyad),
      hazirlayanPersonelUnvan: hazirlayanPersonel?.unvan || "",
      hazirlayanTelefon: hazirlayanPersonel?.telefon || "",
      talepEdenPersonelAdi: cleanPersonelName(talepEdenPersonel?.ad_soyad),
      talepEdenPersonelUnvan: talepEdenPersonel?.unvan || "",
      talepEdenTelefon: talepEdenPersonel?.telefon || "",
      onaylayanPersonelAdi: cleanPersonelName(onaylayanPersonel?.ad_soyad) ||
        (isKurumLevelOnlyAntet ? effectiveHarcamaYetkilisiAdi : ""),
      onaylayanPersonelUnvan: onaylayanPersonel?.unvan ||
        (isKurumLevelOnlyAntet ? effectiveHarcamaYetkilisiUnvan : ""),
      harcamaYetkilisiAdi: effectiveHarcamaYetkilisiAdi,
      harcamaYetkilisiUnvan: effectiveHarcamaYetkilisiUnvan,
      muhatapBirim: (() => {
        const cleanDocId = String(documentId || "")
          .replace(/\.html$/i, "")
          .trim();
        const canonicalDocKey = (resolveTemplateKey(cleanDocId) || cleanDocId)
          .replace(/_/g, "-");
        const isButceSorgusu = canonicalDocKey === "butce-sorgusu";
        if (isButceSorgusu) {
          return (
            String((kurum as any)?.muhasebe_birim_adi || "").trim() ||
            String(settingsMap.muhasebeBirimAdi || "").trim() ||
            String((dosya as any)?.muhasebe_birimi || "").trim() ||
            "STRATEJİ GELİŞTİRME DAİRE BAŞKANLIĞINA"
          );
        }
        return (
          (birimListesi as any[]).find((b: any) =>
            b.id === (dosya as any)?.birim_id
          )?.sunum_makami ||
          (birimListesi as any[]).find((b: any) =>
            b.id === (dosya as any)?.birim_id
          )?.birim_adi ||
          "STRATEJİ GELİŞTİRME DAİRE BAŞKANLIĞINA"
        );
      })(),
      sunumMakami: (birimListesi as any[]).find((b: any) =>
        b.id === (dosya as any)?.birim_id
      )?.sunum_makami ||
        (birimListesi as any[]).find((b: any) =>
          b.id === (dosya as any)?.birim_id
        )?.birim_adi ||
        "STRATEJİ GELİŞTİRME DAİRE BAŞKANLIĞINA",
      antetSatir1: antetSatirlari[0] || "",
      antetSatir2: antetSatirlari[1] || "",
      antetSatir3: antetSatirlari[2] || "",
      antetSatir4: antetSatirlari[3] || "",
      ustKurumAdi: (kurum as any)?.ust_kurum_adi || "",
      detsisKodu: (kurum as any)?.detsis_kodu || (kurum as any)?.dtvt_kodu ||
        settingsMap.detsisKodu || "",
      eButceKodu: (dosya as any)?.e_butce || (kurum as any)?.ebutce_kodu ||
        settingsMap.eButceKodu || "",
      say2000iKodu: (dosya as any)?.say2000i || (kurum as any)?.say2000i_kodu ||
        settingsMap.say2000iKodu || "",
      muhasebeBirimKodu: (kurum as any)?.muhasebe_birim_kodu ||
        (dosya as any)?.muhasebe_kodu ||
        settingsMap.muhasebeBirimKodu ||
        "",
      muhasebeBirimAdi: (kurum as any)?.muhasebe_birim_adi ||
        settingsMap.muhasebeBirimAdi || "",
      harcamaBirimKodu: (kurum as any)?.harcama_birim_kodu ||
        (dosya as any)?.harcama_birim_kodu ||
        settingsMap.harcamaBirimKodu ||
        "",
      harcamaBirimAdi: (kurum as any)?.harcama_birim_adi ||
        settingsMap.harcamaBirimAdi || "",
      kurumAdresi: (kurum as any)?.adres || settingsMap.address || "",
      kurumIl: (kurum as any)?.il || settingsMap.city || "",
      kurumIlce: (kurum as any)?.ilce || settingsMap.district || "",
      kurumTelefon: (kurum as any)?.telefon || settingsMap.phone || "",
      kurumEposta: (kurum as any)?.eposta || settingsMap.email || "",
      kurumAdres: (kurum as any)?.adres || settingsMap.address || "",
      kurumWeb: (kurum as any)?.web_sitesi || (kurum as any)?.web ||
        settingsMap.website || "",
      kurumKep: (kurum as any)?.kep_adresi || (kurum as any)?.kep ||
        settingsMap.kep || "",
      kurumIci: [
          "arastirma-mektubu",
          "fiyat-arastirma-mektubu",
          "teklif-isteme-mektubu",
          "birim-fiyat-teklif-mektubu",
        ].includes(documentId)
        ? false
        : settingsMap.defaultKurumIci !== undefined
        ? settingsMap.defaultKurumIci !== "false"
        : true,
      limitType: (kurum as any)?.limit_tipi || settingsMap.limitType || "diger",
      odenekTertibi: (dosya as any)?.odenek_tertibi || "",
      butceTertibi: (dosya as any)?.odenek_tertibi || "",
      kullanilabilirOdenek: (dosya as any)?.kullanilabilir_odenek
        ? String((dosya as any).kullanilabilir_odenek)
        : "",
      butceYili: (dosya as any)?.butce_yili ||
        (dosya as any)?.butce_yili_str ||
        new Date().getFullYear().toString(),
      odenekKalemi: (dosya as any)?.odenek_kalemi || "",
      butceGerekce: (dosya as any)?.butce_gerekce || "",
      solLogo,
      sagLogo,
      dosyaNo: (dosya as any)?.temin_no || "",
      teminNo: (dosya as any)?.temin_no || "",
      konu: (dosya as any)?.konu || "",
      isinAdi: (dosya as any)?.konu || "",
      isinTanimi:
        (dosya as any)?.isin_tanimi ||
        (dosya as any)?.isin_aciklamasi ||
        (dosya as any)?.konu ||
        "",
      isinAciklamasi: (dosya as any)?.isin_aciklamasi || "",
      yaklasikMaliyet: (dosya as any)?.yaklasik_maliyet
        ? Number((dosya as any).yaklasik_maliyet).toLocaleString("tr-TR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
        : formattedGrandTotal,
      genelToplam: formattedGrandTotal,
      kazananFirma: winnerFirm,
      enUygunFirma: winnerFirm,
      kazananFirmaAdi: winnerFirm.unvan || "",
      enUygunTeklifVerenFirma: winnerFirm.unvan || "",
      yukleniciFirma: winnerFirm.unvan || "",
      yukleniciYetkili: winnerFirm.yetkili_ad_soyad || "",
      yukleniciAdresi: winnerFirm.adres || "",
      yukleniciIlce: winnerFirm.ilce || "",
      yukleniciIl: winnerFirm.il || "",
      teslimGun: (dosya as any)?.teslim_gun !== undefined &&
          (dosya as any)?.teslim_gun !== null &&
          String((dosya as any).teslim_gun).trim() !== ""
        ? String((dosya as any).teslim_gun)
        : "7",
      teslimGunu: (dosya as any)?.teslim_gun !== undefined &&
          (dosya as any)?.teslim_gun !== null &&
          String((dosya as any).teslim_gun).trim() !== ""
        ? String((dosya as any).teslim_gun)
        : "7",
      teslimTarihi: (dosya as any)?.teslim_tarihi || "",
      dosyaAcilisTarihi: formatTurkishDate(
        (dosya as any)?.dosya_acilis_tarihi || (dosya as any)?.tarih ||
          (dosya as any)?.created_at,
      ),
      acilisTarihi: formatTurkishDate(
        (dosya as any)?.dosya_acilis_tarihi || (dosya as any)?.tarih ||
          (dosya as any)?.created_at,
      ),
      dosyaTarihi: formatTurkishDate(
        (dosya as any)?.dosya_acilis_tarihi || (dosya as any)?.tarih ||
          (dosya as any)?.created_at,
      ),
      onayaSunulanTarih: formatTurkishDate(
        (dosya as any)?.temin_tarihi ||
          (dosya as any)?.dosya_acilis_tarihi ||
          (dosya as any)?.tarih ||
          (dosya as any)?.created_at,
      ),
      onayTarihi: formatTurkishDate(
        (dosya as any)?.onay_tarihi || (dosya as any)?.dosya_acilis_tarihi ||
          (dosya as any)?.tarih,
      ),
      tarih: formatTurkishDate(
        (dosya as any)?.dosya_acilis_tarihi || (dosya as any)?.tarih ||
          (dosya as any)?.created_at,
      ),
      evrakSayisi: resolvedEvrakSayisi,
      evrakNo: resolvedEvrakSayisi,
      detsisNo,
      sayisi: resolvedEvrakSayisi.split("/").pop() || "1",
      dosyaSayisi:
        String((dosya as any)?.temin_no || "").trim() ||
        resolvedEvrakSayisi.split("/").pop() ||
        "1",
      ihtiyacKalemleri,
      kalemler: ihtiyacKalemleri,
      items: ihtiyacKalemleri,
      firmaListesi: combinedFirms,
      firmalar: fileFirms,
      firmaToplamlari: firmaTotals,
      firmaToplamlariDetay: firmaTotals,
      komisyon: (() => {
        const eligible = komisyonlar.filter((k: any) =>
          isMemberVisibleInDocument(k, documentId)
        );
        const mapped = eligible.map((k: any) => ({
          adSoyad: cleanPersonelName(k.resolved_ad_soyad || k.ad_soyad),
          unvan: k.resolved_unvan || k.unvan || "",
          gorevi: k.gorev || k.gorevi || "Üye",
          pozisyonu: k.resolved_unvan || k.unvan || "",
        }));
        const seen = new Set<string>();
        return mapped.filter((item: any) => {
          const name = cleanPersonelName(item.adSoyad).toLowerCase();
          if (!name || seen.has(name)) {
            return false;
          }
          seen.add(name);
          return true;
        });
      })(),
      komisyonUyeleri: (() => {
        const eligible = komisyonlar.filter((k: any) =>
          isMemberVisibleInDocument(k, documentId)
        );
        const mapped = eligible.map((k: any) => ({
          adSoyad: cleanPersonelName(k.resolved_ad_soyad || k.ad_soyad),
          unvan: k.resolved_unvan || k.unvan || "",
          gorev: k.gorev || k.gorevi || "Üye",
          gorevi: k.gorev || k.gorevi || "Üye",
          pozisyonu: k.resolved_unvan || k.unvan || "",
        }));
        const seen = new Set<string>();
        return mapped.filter((item: any) => {
          const name = cleanPersonelName(item.adSoyad).toLowerCase();
          if (!name || seen.has(name)) {
            return false;
          }
          seen.add(name);
          return true;
        });
      })(),
      fiyatKomisyonu: (() => {
        const eligible = komisyonlar.filter(
          (k: any) =>
            resolveCommissionCategory(k) === "maliyet" &&
            isMemberVisibleInDocument(k, documentId),
        );
        const mapped = eligible.map((k: any) => ({
          adSoyad: cleanPersonelName(k.resolved_ad_soyad || k.ad_soyad),
          unvan: k.resolved_unvan || k.unvan || "",
          gorevi: k.gorev || k.gorevi || "Üye",
          pozisyonu: k.resolved_unvan || k.unvan || "",
        }));
        const seen = new Set<string>();
        return mapped.filter((item: any) => {
          const name = cleanPersonelName(item.adSoyad).toLowerCase();
          if (!name || seen.has(name)) {
            return false;
          }
          seen.add(name);
          return true;
        });
      })(),
      gorevlendirilenler: (() => {
        const eligible = komisyonlar.filter(
          (k: any) =>
            resolveCommissionCategory(k) === "maliyet" &&
            isMemberVisibleInDocument(k, documentId),
        );
        const activeOfficers = eligible.filter((k: any) => {
          const combined = `${k.resolved_ad_soyad || k.ad_soyad || ""} ${
            k.resolved_unvan || k.unvan || ""
          } ${k.gorev || ""}`.toLowerCase();
          return (
            !combined.includes("harcama yetkili") &&
            !combined.includes("gerçekleştirme") &&
            !combined.includes("gerceklestirme") &&
            !combined.includes("muhasebe") &&
            !combined.includes("satın alma harcama") &&
            !combined.includes("talep eden") &&
            !combined.includes("hazırlayan") &&
            !combined.includes("onaylayan")
          );
        });
        const listToUse = activeOfficers.length > 0 ? activeOfficers : eligible;
        const mapped = listToUse.map((k: any) => ({
          adSoyad: cleanPersonelName(k.resolved_ad_soyad || k.ad_soyad),
          unvan: k.resolved_unvan || k.unvan || "",
          gorevi: k.gorev || k.gorevi || "Fiyat Araştırma Görevlisi",
          pozisyonu: k.resolved_unvan || k.unvan || "",
        }));
        const seen = new Set<string>();
        return mapped.filter((item: any) => {
          const name = cleanPersonelName(item.adSoyad).toLowerCase();
          if (!name || seen.has(name)) {
            return false;
          }
          seen.add(name);
          return true;
        });
      })(),
      gorevliler: (() => {
        const eligible = komisyonlar.filter(
          (k: any) =>
            resolveCommissionCategory(k) === "maliyet" &&
            isMemberVisibleInDocument(k, documentId),
        );
        const activeOfficers = eligible.filter((k: any) => {
          const combined = `${k.resolved_ad_soyad || k.ad_soyad || ""} ${
            k.resolved_unvan || k.unvan || ""
          } ${k.gorev || ""}`.toLowerCase();
          return (
            !combined.includes("harcama yetkili") &&
            !combined.includes("gerçekleştirme") &&
            !combined.includes("gerceklestirme") &&
            !combined.includes("muhasebe") &&
            !combined.includes("satın alma harcama") &&
            !combined.includes("talep eden") &&
            !combined.includes("hazırlayan") &&
            !combined.includes("onaylayan")
          );
        });
        const listToUse = activeOfficers.length > 0 ? activeOfficers : eligible;
        const mapped = listToUse.map((k: any) => ({
          adSoyad: cleanPersonelName(k.resolved_ad_soyad || k.ad_soyad),
          unvan: k.resolved_unvan || k.unvan || "",
          gorevi: k.gorev || k.gorevi || "Fiyat Araştırma Görevlisi",
          pozisyonu: k.resolved_unvan || k.unvan || "",
        }));
        const seen = new Set<string>();
        return mapped.filter((item: any) => {
          const name = cleanPersonelName(item.adSoyad).toLowerCase();
          if (!name || seen.has(name)) {
            return false;
          }
          seen.add(name);
          return true;
        });
      })(),
      dagitimListesi: (() => {
        const eligible = komisyonlar.filter(
          (k: any) =>
            resolveCommissionCategory(k) === "maliyet" &&
            isMemberVisibleInDocument(k, documentId),
        );
        const activeOfficers = eligible.filter((k: any) => {
          const combined = `${k.resolved_ad_soyad || k.ad_soyad || ""} ${
            k.resolved_unvan || k.unvan || ""
          } ${k.gorev || ""}`.toLowerCase();
          return (
            !combined.includes("harcama yetkili") &&
            !combined.includes("gerçekleştirme") &&
            !combined.includes("gerceklestirme") &&
            !combined.includes("muhasebe") &&
            !combined.includes("satın alma harcama") &&
            !combined.includes("talep eden") &&
            !combined.includes("hazırlayan") &&
            !combined.includes("onaylayan")
          );
        });
        const listToUse = activeOfficers.length > 0 ? activeOfficers : eligible;
        const mapped = listToUse.map((k: any) => ({
          adSoyad: cleanPersonelName(k.resolved_ad_soyad || k.ad_soyad),
          unvan: k.resolved_unvan || k.unvan || "",
          gorevi: k.gorev || k.gorevi || "Fiyat Araştırma Görevlisi",
          pozisyonu: k.resolved_unvan || k.unvan || "",
        }));
        const seen = new Set<string>();
        return mapped.filter((item: any) => {
          const name = cleanPersonelName(item.adSoyad).toLowerCase();
          if (!name || seen.has(name)) return false;
          seen.add(name);
          return true;
        });
      })(),
      muayeneKomisyonu: (() => {
        const eligible = komisyonlar.filter(
          (k: any) =>
            resolveCommissionCategory(k) === "muayene" &&
            isMemberVisibleInDocument(k, documentId),
        );
        const mapped = eligible.map((k: any) => ({
          adSoyad: cleanPersonelName(k.resolved_ad_soyad || k.ad_soyad),
          unvan: k.resolved_unvan || k.unvan || "",
          gorevi: k.gorev || k.gorevi || "Üye",
          pozisyonu: k.resolved_unvan || k.unvan || "",
        }));
        const seen = new Set<string>();
        return mapped.filter((item: any) => {
          const name = cleanPersonelName(item.adSoyad).toLowerCase();
          if (!name || seen.has(name)) return false;
          seen.add(name);
          return true;
        });
      })(),
    };

    return {
      success: true,
      data: {
        dosya,
        kurum,
        solLogo,
        sagLogo,
        settings: settingsMap,
        personelListesi,
        birimListesi,
        firmaListesi: combinedFirms,
        fileFirms,
        items,
        bids,
        komisyonlar,
        savedSnapshot,
        resolvedContext,
      },
    };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}
