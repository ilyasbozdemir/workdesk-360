import { ProcessMapping } from "./types";
import {
  formatDateTR,
  toLocativeSuffix,
  toPossessiveSuffix,
} from "../utils/textHelpers";
import {
  formatOfficialEvrakSayisi,
  resolveEvrakSayisi,
} from "./helpers/resolveEvrakSayisi";
import { resolveAntetSatirlari } from "./helpers/resolveAntetSatirlari";
import { resolveFormula } from "./helpers/resolveFormula";
import { resolveTableArray } from "./helpers/resolveTableArray";
import { resolveCommissionMembers } from "./helpers/resolveCommissionMembers";
import {
  type PrefetchedTableContext,
  resolveSingleColumn,
} from "./helpers/resolveSingleColumn";
import { templateLogger } from "../utils/logger";

export {
  formatDateTR,
  formatOfficialEvrakSayisi,
  resolveAntetSatirlari,
  resolveEvrakSayisi,
  resolveFormula,
  toLocativeSuffix,
  toPossessiveSuffix,
};

/**
 * Resolves all variables in a ProcessMapping using database query execution.
 * Production-hardened with query deduplication, automatic cache eviction on failure,
 * single-roundtrip logo extraction and Turkish date normalization.
 */
export async function resolveTemplateData(
  mapping: ProcessMapping,
  activeDosyaId: number,
  rawQueryExecutor: (sql: string, params: any[]) => Promise<any[]>,
  templateId?: string,
): Promise<Record<string, any>> {
  // Query cache with automatic eviction on rejection
  const queryCache = new Map<string, Promise<any[]>>();
  const queryExecutor = (sql: string, params: any[]): Promise<any[]> => {
    const key = `${sql}__${JSON.stringify(params)}`;
    if (!queryCache.has(key)) {
      const p = rawQueryExecutor(sql, params).catch((err) => {
        // Evict failed promise so future attempts or retries can re-execute cleanly
        queryCache.delete(key);
        return Promise.reject(err);
      });
      queryCache.set(key, p);
    }
    return queryCache.get(key)!;
  };

  // P1 N+1 Optimizasyonu: Ana tabloları paralel olarak bir kez çek ve tüm tekil
  // kolon çözümlemelerinde ortak bellek bağlamı (PrefetchedTableContext) olarak kullan.
  const prefetched: PrefetchedTableContext = {
    dosyaRow: null,
    kurumRow: null,
    kurumRowLoaded: false,
    kurumPrefetchCompleted: false,
    personelById: new Map<number, Record<string, any>>(),
    firmaById: new Map<number, Record<string, any>>(),
    birimById: new Map<number, Record<string, any>>(),
    personelFirstRow: null,
    personelFirstRowLoaded: false,
  };

  // Son Alım Fiyat Cetveli gibi bazı şablonlar personel ID'si taşımadan
  // TANIM_Personel'in ilk satırını doğrudan okur. Bu satırı bir kez prefetch et;
  // mapping'de böyle bir alan yoksa ek sorgu üretme.
  const needsPersonelFirstRow = Object.values(mapping).some(
    (rule) =>
      rule?.tablo === "TANIM_Personel" &&
      rule.deger === undefined &&
      !rule.formul &&
      !rule.iliskiliTablo &&
      !rule.iliskili_id &&
      Boolean(rule.sutun) &&
      rule.sutun !== "*",
  );

  if (activeDosyaId) {
    const personelFirstRowPromise = needsPersonelFirstRow
      ? queryExecutor("SELECT * FROM TANIM_Personel LIMIT 1", [])
        .then((rows) => ({ loaded: true, row: rows?.[0] || null }))
        .catch(() => ({ loaded: false, row: null }))
      : Promise.resolve({ loaded: false, row: null });

    const [dosyaRes, kurumResult, personelFirstRes] = await Promise.all([
      queryExecutor("SELECT * FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1", [
        activeDosyaId,
      ]).catch(() => []),
      queryExecutor(
        "SELECT * FROM TANIM_Kurum WHERE COALESCE(is_deleted, 0) = 0 ORDER BY id ASC LIMIT 1",
        [],
      )
        .then((rows) => {
          const row = rows?.[0] || null;
          return { loaded: Boolean(row), completed: true, row };
        })
        .catch(() =>
          queryExecutor("SELECT * FROM TANIM_Kurum ORDER BY id ASC LIMIT 1", [])
            .then((rows) => {
              const row = rows?.[0] || null;
              return { loaded: Boolean(row), completed: true, row };
            })
            .catch(() => ({ loaded: false, completed: false, row: null }))
        ),
      personelFirstRowPromise,
    ]);
    prefetched.dosyaRow = dosyaRes?.[0] || null;
    prefetched.kurumRow = kurumResult.row;
    prefetched.kurumRowLoaded = kurumResult.loaded;
    prefetched.kurumPrefetchCompleted = kurumResult.completed;
    if (personelFirstRes.loaded) {
      prefetched.personelFirstRow = personelFirstRes.row;
      prefetched.personelFirstRowLoaded = true;
    }

    // İlişkili personel, firma ve birim kayıtlarını tek seferde toplu çek (N+1 LEFT JOIN'leri ortadan kaldır)
    if (prefetched.dosyaRow) {
      const d = prefetched.dosyaRow;
      const personelIdSet = new Set<number>();
      for (
        const col of [
          "onay_personel_id",
          "hazirlayan_personel_id",
          "talep_eden_personel_id",
          "sunan_personel_id",
          "irtibat_yetkilisi_id",
          "gerceklestirme_gorevlisi_id",
          "muhasebe_yetkilisi_id",
          "mutemet_id",
        ]
      ) {
        const val = Number(d[col]);
        if (Number.isInteger(val) && val > 0) personelIdSet.add(val);
      }

      const batchPromises: Promise<void>[] = [];
      if (personelIdSet.size > 0) {
        const ids = Array.from(personelIdSet);
        const placeholders = ids.map(() => "?").join(", ");
        batchPromises.push(
          queryExecutor(
            `SELECT * FROM TANIM_Personel WHERE id IN (${placeholders})`,
            ids,
          )
            .then((rows) => {
              for (const row of rows || []) {
                const rid = Number(row?.id);
                if (Number.isInteger(rid) && rid > 0) {
                  prefetched.personelById.set(rid, row);
                }
              }
            })
            .catch(() => {}),
        );
      }

      const firmaId = Number(d.firma_id);
      if (Number.isInteger(firmaId) && firmaId > 0) {
        batchPromises.push(
          queryExecutor("SELECT * FROM TANIM_Firma WHERE id = ? LIMIT 1", [
            firmaId,
          ])
            .then((rows) => {
              if (rows?.[0]) prefetched.firmaById.set(firmaId, rows[0]);
            })
            .catch(() => {}),
        );
      }

      const birimId = Number(d.birim_id);
      if (Number.isInteger(birimId) && birimId > 0) {
        batchPromises.push(
          queryExecutor("SELECT * FROM TANIM_Birim WHERE id = ? LIMIT 1", [
            birimId,
          ])
            .then((rows) => {
              if (rows?.[0]) prefetched.birimById.set(birimId, rows[0]);
            })
            .catch(() => {}),
        );
      }

      if (batchPromises.length > 0) {
        await Promise.all(batchPromises);
      }
    }
  }

  const resolvedPayload: Record<string, any> = {};
  let evrakSayisiResolved = false;

  for (const [sablonDegiskeni, rule] of Object.entries(mapping)) {
    // 0. Automatic official evrakSayisi formatting (E-DETSIS-SDP-0001)
    if (sablonDegiskeni === "evrakSayisi" && rule.deger === undefined) {
      resolvedPayload["evrakSayisi"] = await resolveEvrakSayisi(
        activeDosyaId,
        queryExecutor,
        prefetched,
      );
      evrakSayisiResolved = true;
      continue;
    }

    // 0.b Automatic institution antet lines formatting
    if (sablonDegiskeni === "antetSatirlari" && !rule.deger) {
      resolvedPayload["antetSatirlari"] = await resolveAntetSatirlari(
        activeDosyaId,
        queryExecutor,
        undefined,
        prefetched,
      );
      continue;
    }

    // 1. Static value
    if (rule.deger !== undefined) {
      resolvedPayload[sablonDegiskeni] = rule.deger;
      continue;
    }

    // 2. Formula value
    if (rule.formul) {
      resolvedPayload[sablonDegiskeni] = await resolveFormula(
        rule.formul,
        activeDosyaId,
        queryExecutor,
        prefetched,
      );
      continue;
    }

    // 3. Array of objects (e.g. ihtiyacKalemleri)
    if (
      rule.tablo && rule.sutun === "*" && rule.altEslestirme && rule.iliskili_id
    ) {
      await resolveTableArray(
        rule,
        activeDosyaId,
        queryExecutor,
        resolvedPayload,
        sablonDegiskeni,
        templateId,
      );
      continue;
    }

    // 3.5 Commission members
    if (
      sablonDegiskeni === "fiyatKomisyonu" ||
      sablonDegiskeni === "muayeneKomisyonu" ||
      sablonDegiskeni === "yaklasikMaliyetKomisyonu" ||
      sablonDegiskeni === "komisyon" ||
      sablonDegiskeni === "komisyonUyeleri" ||
      sablonDegiskeni === "gorevlendirilenler"
    ) {
      await resolveCommissionMembers(
        sablonDegiskeni,
        activeDosyaId,
        templateId,
        queryExecutor,
        resolvedPayload,
      );
      continue;
    }

    // 4. Single table columns or JSON array of strings
    if (rule.tablo && rule.sutun && rule.sutun !== "*") {
      // DATA_TeminKomisyon tablosundaki rol bazlı tekil alanlar (muhasebeYetkilisiAdi, mutemetAdi vb.)
      // körü körüne ilk satırı (LIMIT 1) almamalıdır; resolveCommissionMembers / resolveTableArray çözer.
      if (
        rule.tablo === "DATA_TeminKomisyon" &&
        (sablonDegiskeni === "muhasebeYetkilisiAdi" ||
          sablonDegiskeni === "muhasebeYetkilisi" ||
          sablonDegiskeni === "mutemetAdi" ||
          sablonDegiskeni === "mutemetUnvan" ||
          sablonDegiskeni === "gerceklestirmeGorevlisiAdi" ||
          sablonDegiskeni === "gerceklestirmeGorevlisiUnvan")
      ) {
        continue;
      }
      await resolveSingleColumn(
        rule,
        sablonDegiskeni,
        activeDosyaId,
        queryExecutor,
        resolvedPayload,
        prefetched,
      );
    }
  }

  // Automatic solLogo and sagLogo fallback: Önce prefetched TANIM_Kurum satırından oku, yoksa tek sorgu at
  if (!resolvedPayload["solLogo"] || !resolvedPayload["sagLogo"]) {
    try {
      const row = prefetched.kurumRow ??
        (prefetched.kurumRowLoaded ? null : (
          await queryExecutor(
            "SELECT logo_sol, logo_sag FROM TANIM_Kurum LIMIT 1",
            [],
          )
        )?.[0]);
      if (row) {
        if (!resolvedPayload["solLogo"] && row.logo_sol) {
          const clean = String(row.logo_sol).replace(/['"]+/g, "").trim();
          if (clean) resolvedPayload["solLogo"] = row.logo_sol;
        }
        if (!resolvedPayload["sagLogo"] && row.logo_sag) {
          const clean = String(row.logo_sag).replace(/['"]+/g, "").trim();
          if (clean) resolvedPayload["sagLogo"] = row.logo_sag;
        }
      }
    } catch (err) {
      templateLogger.warnFallback(
        "resolveTemplateData",
        "Kurum logoları çekilemedi",
        err,
      );
    }

    // Fallback: settings table for both left & right logos in a single query
    if (!resolvedPayload["solLogo"] || !resolvedPayload["sagLogo"]) {
      try {
        const ayarRes = await queryExecutor(
          "SELECT key, value FROM settings WHERE key IN ('logoLeft', 'sol_logo', 'logoRight', 'sag_logo')",
          [],
        );
        if (!resolvedPayload["solLogo"]) {
          const logoVal = ayarRes?.find((r: any) =>
            r.key === "logoLeft" || r.key === "sol_logo"
          )?.value;
          const clean = logoVal
            ? String(logoVal).replace(/['"]+/g, "").trim()
            : "";
          if (clean) resolvedPayload["solLogo"] = logoVal;
        }
        if (!resolvedPayload["sagLogo"]) {
          const logoVal = ayarRes?.find((r: any) =>
            r.key === "logoRight" || r.key === "sag_logo"
          )?.value;
          const clean = logoVal
            ? String(logoVal).replace(/['"]+/g, "").trim()
            : "";
          if (clean) resolvedPayload["sagLogo"] = logoVal;
        }
      } catch (err) {
        templateLogger.warnFallback(
          "resolveTemplateData",
          "Ayarlar tablosundan logolar çekilemedi",
          err,
        );
      }
    }
  }

  // Format all date variables into Turkish GG.AA.YYYY format & fallback to file date
  let defaultFileDate = "";
  try {
    const dRow = prefetched.dosyaRow ??
      (
        await queryExecutor(
          "SELECT dosya_acilis_tarihi, temin_tarihi, created_at FROM DATA_TeminDosyasi WHERE id = ? LIMIT 1",
          [activeDosyaId],
        )
      )?.[0];
    if (dRow) {
      defaultFileDate = formatDateTR(
        dRow.dosya_acilis_tarihi || dRow.temin_tarihi || dRow.created_at,
      );
    }
  } catch (err) {
    templateLogger.warnFallback(
      "resolveTemplateData",
      "Dosya tarihi çekilemedi",
      err,
    );
  }

  for (const key of Object.keys(resolvedPayload)) {
    const keyLower = key.toLowerCase();
    const val = resolvedPayload[key];
    if (keyLower.includes("saat")) {
      if (typeof val === "string") {
        const clean = val.trim();
        if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(clean)) {
          const [h, m] = clean.split(":");
          resolvedPayload[key] = `${h.padStart(2, "0")}:${m}`;
        } else {
          const timeMatch = clean.match(/[T ]\s*(\d{1,2}:\d{2})/);
          if (timeMatch) {
            const [h, m] = timeMatch[1].split(":");
            const normalized = `${h.padStart(2, "0")}:${m}`;
            resolvedPayload[key] = normalized === "00:00" ? "" : normalized;
          } else if (
            /^\d{4}-\d{2}-\d{2}$/.test(clean) ||
            /^\d{2}[./]\d{2}[./]\d{4}$/.test(clean)
          ) {
            resolvedPayload[key] = "";
          }
        }
      }
      continue;
    }
    if (key === "son_teklif_verme_tarihi") {
      if (typeof val === "string") {
        const clean = val.trim();
        if (!clean || clean.startsWith("[Belirtilmedi")) {
          resolvedPayload[key] = defaultFileDate || formatDateTR(new Date());
        } else {
          const datePart = formatDateTR(clean);
          const timeMatch = clean.match(/[T ]\s*(\d{1,2}:\d{2})/);
          if (timeMatch) {
            const [h, m] = timeMatch[1].split(":");
            const normalizedTime = `${h.padStart(2, "0")}:${m}`;
            resolvedPayload[key] = normalizedTime === "00:00"
              ? datePart
              : `${datePart} ${normalizedTime}`;
          } else {
            resolvedPayload[key] = datePart;
          }
        }
      } else if (!val) {
        resolvedPayload[key] = defaultFileDate || formatDateTR(new Date());
      }
      continue;
    }
    if (
      keyLower.includes("tarih") &&
      (!val || String(val).trim() === "" ||
        String(val).startsWith("[Belirtilmedi"))
    ) {
      resolvedPayload[key] = defaultFileDate || formatDateTR(new Date());
    } else if (
      typeof val === "string" &&
      (/^\d{4}-\d{2}-\d{2}/.test(val) || keyLower.includes("tarih"))
    ) {
      resolvedPayload[key] = formatDateTR(val);
    }
  }

  // Ensure official EBYS / E-DETSİS evrakSayisi format (E-10234521-934.01-0001) is populated for all templates
  if (
    !evrakSayisiResolved ||
    !resolvedPayload["evrakSayisi"] ||
    String(resolvedPayload["evrakSayisi"]).trim() === "" ||
    String(resolvedPayload["evrakSayisi"]).includes("/")
  ) {
    resolvedPayload["evrakSayisi"] = await resolveEvrakSayisi(
      activeDosyaId,
      queryExecutor,
      prefetched,
    );
  }
  if (!resolvedPayload["evrakNo"]) {
    resolvedPayload["evrakNo"] = resolvedPayload["evrakSayisi"];
  }

  if (
    Object.prototype.hasOwnProperty.call(
      resolvedPayload,
      "son_teklif_verme_tarihi",
    )
  ) {
    console.log("[mappingResolver] sonTeklif debug:", {
      templateId,
      dosyaId: activeDosyaId,
      dbRaw: prefetched.dosyaRow?.son_teklif_verme_tarihi,
      son_teklif_verme_tarihi: resolvedPayload["son_teklif_verme_tarihi"],
    });
  }

  return resolvedPayload;
}
