import {
  DocumentDataResolver,
  DocumentEngine,
  DocumentResolutionContext,
} from "@worksuite-360/document-engine";
import { TemplateResolver } from "../../resolver/TemplateResolver";
import { getTemplateMapping } from "../../registry";
import { isMuayeneOrKabulTemplate } from "../../services/commissionResolver";
import { defineNonEnumerableAliases } from "../../services/nonEnumerableAliases";

export type ProcessMappingProvider = (processPath: string) => any;

/**
 * @purpose Genel belge veri çözücüsü. Şablonun data.mapping.ts tanımını okuyarak SQLite verilerini derler.
 * @source DATA_TeminDosyasi, DATA_TeminKalem, TANIM_Kurum, TANIM_Personel, DATA_TeminFirma
 * @scope dosyaId, templateKey
 * @usedBy Tüm Temin 360 şablonları (ihtiyac-listesi, ihtiyac-talep-formu, luzum-muzekkeresi vb.)
 * @see packages/document-templates/src/resolver/TemplateResolver.ts
 *
 * Veri çözümleme Document Engine tarafından yürütülür.
 * Şablona özel paralel SQL resolver sınıfları oluşturulmamalıdır.
 */
export class DefaultDocumentResolver
  implements DocumentDataResolver<Record<string, unknown>> {
  private static mappingProvider: ProcessMappingProvider | null = null;

  static setMappingProvider(provider: ProcessMappingProvider | null): void {
    this.mappingProvider = provider;
  }

  async resolve(
    context: DocumentResolutionContext,
  ): Promise<Record<string, unknown>> {
    const { dosyaId, templateKey, headerData } = context;
    const queryExecutor = context.queryExecutor || DocumentEngine.queryExecutor;

    const mapping = DefaultDocumentResolver.mappingProvider
      ? DefaultDocumentResolver.mappingProvider(templateKey)
      : getTemplateMapping(templateKey);

    const resolver = new TemplateResolver(queryExecutor);
    let baseData: Record<string, unknown> = {};

    try {
      baseData = await resolver.resolve(mapping, dosyaId || 0, templateKey);
    } catch (e) {
      console.warn(
        `[DefaultDocumentResolver] mapping resolver error for "${templateKey}":`,
        e,
      );
    }

    const effectiveTarih = (baseData.dosyaTarihi as string) ||
      (baseData.tarih as string) ||
      headerData.dosyaTarihi ||
      new Date().toISOString().split("T")[0];
    const effectiveKonu = (baseData.konu as string) ||
      (baseData.isinAciklamasi as string) ||
      (baseData.isinAdi as string) ||
      headerData.konu ||
      (baseData.dosyaKonusu as string) ||
      "";

    const isPersonelName = (val: unknown): boolean =>
      typeof val === "string" && val.trim().length > 0 &&
      !/^\d+$/.test(val.trim());

    let hazirlayanAdi = isPersonelName(baseData.hazirlayanPersonelAdi)
      ? String(baseData.hazirlayanPersonelAdi)
      : isPersonelName(headerData.hazirlayanPersonelAdi)
      ? String(headerData.hazirlayanPersonelAdi)
      : "";
    let hazirlayanUnvan = (baseData.hazirlayanPersonelUnvan as string) ||
      headerData.hazirlayanPersonelUnvan || "";
    let hazirlayanTel = (baseData.hazirlayanTelefon as string) ||
      headerData.hazirlayanTelefon || "";
    let hazirlayanMail = (baseData.hazirlayanEposta as string) ||
      headerData.hazirlayanEposta || "";

    let talepEdenAdi = isPersonelName(baseData.talepEdenPersonelAdi)
      ? String(baseData.talepEdenPersonelAdi)
      : isPersonelName(headerData.talepEdenPersonelAdi)
      ? String(headerData.talepEdenPersonelAdi)
      : "";
    let talepEdenUnvan = (baseData.talepEdenPersonelUnvan as string) ||
      headerData.talepEdenPersonelUnvan || "";
    let talepEdenTel = (baseData.talepEdenTelefon as string) ||
      headerData.talepEdenTelefon || "";
    let talepEdenMail = (baseData.talepEdenEposta as string) ||
      headerData.talepEdenEposta || "";

    let onaylayanAdi = isPersonelName(baseData.onaylayanPersonelAdi)
      ? String(baseData.onaylayanPersonelAdi)
      : isPersonelName(headerData.harcamaYetkilisiAdi)
      ? String(headerData.harcamaYetkilisiAdi)
      : "";
    let onaylayanUnvan = (baseData.onaylayanPersonelUnvan as string) ||
      headerData.harcamaYetkilisiUnvan ||
      "Harcama Yetkilisi";

    if (!hazirlayanAdi || !onaylayanAdi || !talepEdenAdi) {
      try {
        const dRows = await queryExecutor(
          "SELECT hazirlayan_personel_id, sunan_personel_id, talep_eden_personel_id, onay_personel_id FROM DATA_TeminDosyasi WHERE id = ?",
          [dosyaId],
        );
        const dRow = dRows && dRows[0] ? dRows[0] : null;
        const pIds = [
          dRow?.hazirlayan_personel_id || dRow?.sunan_personel_id,
          dRow?.talep_eden_personel_id,
          dRow?.onay_personel_id,
        ].filter(Boolean);

        if (pIds.length > 0) {
          const placeholders = pIds.map(() => "?").join(", ");
          const pRows = await queryExecutor(
            `SELECT id, ad_soyad, unvan, telefon, eposta FROM TANIM_Personel WHERE id IN (${placeholders})`,
            pIds,
          );
          const pMap = new Map<number, any>();
          pRows.forEach((p: any) => pMap.set(Number(p.id), p));

          const hazId = dRow?.hazirlayan_personel_id || dRow?.sunan_personel_id;
          if (hazId && pMap.has(Number(hazId)) && !hazirlayanAdi) {
            const p = pMap.get(Number(hazId));
            hazirlayanAdi = p.ad_soyad || "";
            hazirlayanUnvan = p.unvan || "";
            hazirlayanTel = p.telefon || "";
            hazirlayanMail = p.eposta || "";
          }
          const talId = dRow?.talep_eden_personel_id;
          if (talId && pMap.has(Number(talId)) && !talepEdenAdi) {
            const p = pMap.get(Number(talId));
            talepEdenAdi = p.ad_soyad || "";
            talepEdenUnvan = p.unvan || "";
            talepEdenTel = p.telefon || "";
            talepEdenMail = p.eposta || "";
          }
          const onayId = dRow?.onay_personel_id;
          if (onayId && pMap.has(Number(onayId)) && !onaylayanAdi) {
            const p = pMap.get(Number(onayId));
            onaylayanAdi = p.ad_soyad || "";
            onaylayanUnvan = p.unvan || "";
          }
        }

        // Rol İzolasyonu (Tebliğ 40666): Dosyada Hazırlayan/Talep Eden atanmamışsa
        // TANIM_Personel'den rastgele ilk kişiyi (örn. Belediye Başkanı / Harcama Yetkilisi)
        // otomatik çekme; boş bırak ki kullanıcı manuel veya personel seçiciden belirlesin.
      } catch {
        // Fallback error safely ignored
      }
    }

    if (!talepEdenAdi) {
      talepEdenAdi = hazirlayanAdi;
      talepEdenUnvan = hazirlayanUnvan;
      talepEdenTel = hazirlayanTel;
      talepEdenMail = hazirlayanMail;
    }

    const items = (baseData.ihtiyacKalemleri as any[]) ||
      (baseData.kalemler as any[]) ||
      (baseData.items as any[]) ||
      [];

    const isMuayeneTpl = isMuayeneOrKabulTemplate(templateKey);
    const activeCommissionList = isMuayeneTpl
      ? (Array.isArray(baseData.muayeneKomisyonu) ? baseData.muayeneKomisyonu : undefined)
      : (Array.isArray(baseData.fiyatKomisyonu) ? baseData.fiyatKomisyonu : undefined);

    const resolvedResult = {
      ...baseData,
      ...(activeCommissionList && activeCommissionList.length > 0
        ? {
            komisyon:
              Array.isArray(baseData.komisyon) && baseData.komisyon.length > 0
                ? baseData.komisyon
                : activeCommissionList,
            komisyonUyeleri:
              Array.isArray(baseData.komisyonUyeleri) && baseData.komisyonUyeleri.length > 0
                ? baseData.komisyonUyeleri
                : activeCommissionList,
            fiyatArastirmaGorevlileri:
              !isMuayeneTpl &&
                !(Array.isArray(baseData.fiyatArastirmaGorevlileri) &&
                  baseData.fiyatArastirmaGorevlileri.length > 0)
                ? activeCommissionList
                : baseData.fiyatArastirmaGorevlileri,
            gorevlendirilenler:
              Array.isArray(baseData.gorevlendirilenler) && baseData.gorevlendirilenler.length > 0
                ? baseData.gorevlendirilenler
                : activeCommissionList,
            dagitimListesi:
              Array.isArray(baseData.dagitimListesi) && baseData.dagitimListesi.length > 0
                ? baseData.dagitimListesi
                : activeCommissionList,
          }
        : {}),
      dosyaId: dosyaId || 0,
      dosyaNo: (baseData.dosyaNo as string) ||
        (baseData.teminNo as string) ||
        headerData.dosyaNo ||
        "",
      dosyaKonusu: effectiveKonu,
      konu: effectiveKonu,
      dosyaTarihi: effectiveTarih,
      tarih: effectiveTarih,
      antetSatirlari: headerData.antetSatirlari,
      kurumUst: headerData.kurumUst,
      kurumAdi: headerData.kurumAdi,
      mudurluk: headerData.mudurluk,
      ihtiyacYeri: (baseData.ihtiyacYeri as string) || headerData.mudurluk ||
        "",
      solLogo: headerData.solLogo,
      sagLogo: headerData.sagLogo,
      evrakSayisi: headerData.evrakSayisi || (baseData.evrakSayisi as string) ||
        "",
      sunulacakMakamAdi: (() => {
        const hMakam =
          (headerData.sunulacakMakamAdi || headerData.sunulacakMakam)
            ? String(headerData.sunulacakMakamAdi || headerData.sunulacakMakam)
              .trim()
            : "";
        const bMakam = baseData.sunulacakMakamAdi
          ? String(baseData.sunulacakMakamAdi).trim()
          : "";
        const kAdi = headerData.kurumAdi
          ? String(headerData.kurumAdi).trim()
          : "";
        const sKurum = (headerData as any).sunulacakKurumAdi
          ? String((headerData as any).sunulacakKurumAdi).trim()
          : "";

        const isBareB = !bMakam ||
          bMakam === kAdi ||
          bMakam === sKurum ||
          (kAdi &&
            bMakam.toLocaleLowerCase("tr-TR") ===
              kAdi.toLocaleLowerCase("tr-TR")) ||
          (sKurum &&
            bMakam.toLocaleLowerCase("tr-TR") ===
              sKurum.toLocaleLowerCase("tr-TR")) ||
          (hMakam && hMakam.toLocaleUpperCase("tr-TR").includes("MAKAM") &&
            !bMakam.toLocaleUpperCase("tr-TR").includes("MAKAM") &&
            !bMakam.toLocaleUpperCase("tr-TR").endsWith("NE") &&
            !bMakam.toLocaleUpperCase("tr-TR").endsWith("NA"));

        if (hMakam && isBareB) {
          return hMakam;
        }
        return bMakam || hMakam ||
          (headerData.harcamaYetkilisiUnvan
            ? `${headerData.harcamaYetkilisiUnvan.toUpperCase()}`
            : "HARCAMA YETKİLİSİ MAKAMINA");
      })(),
      hazirlayanPersonelAdi: hazirlayanAdi,
      hazirlayanPersonelUnvan: hazirlayanUnvan,
      hazirlayanTelefon: hazirlayanTel,
      hazirlayanEposta: hazirlayanMail,
      talepEdenPersonelAdi: talepEdenAdi,
      talepEdenPersonelUnvan: talepEdenUnvan,
      talepEdenTelefon: talepEdenTel,
      talepEdenEposta: talepEdenMail,
      onaylayanPersonelAdi: onaylayanAdi,
      onaylayanPersonelUnvan: onaylayanUnvan,
      onayTarihi: (baseData.onayTarihi as string) || effectiveTarih,
      onayaSunulanTarih: (baseData.onayaSunulanTarih as string) ||
        effectiveTarih,
      maddeNo: (baseData.maddeNo as string) ||
        (baseData.teminSekli as string) ||
        (baseData.ihaleSekli as string) || "22/d",
      teminSekli: (baseData.teminSekli as string) ||
        (baseData.maddeNo as string) ||
        (baseData.ihaleSekli as string) || "22/d",
      aciklama: (baseData.aciklama as string) ||
        (baseData.isinAciklamasi as string) ||
        effectiveKonu,
      isinAciklamasi: (baseData.isinAciklamasi as string) ||
        (baseData.aciklama as string) ||
        effectiveKonu,
      ihtiyacKalemleri: items,
    };

    // baseData'dan gelen mükerrer liste anahtarlarını temizle; aliaslar
    // kanonik listeye bağlanır.
    delete (resolvedResult as Record<string, unknown>).kalemler
    delete (resolvedResult as Record<string, unknown>).items

    const aliasMap: Record<string, string> = {
      kalemler: 'ihtiyacKalemleri',
      items: 'ihtiyacKalemleri'
    }

    // Aynı değeri taşıyan diğer aliasları da tekilleştir. Değerler farklıysa
    // (anlam ayrımı olabilir) dokunma; yalnızca birebir eşit olanlar alias olur.
    const candidateAliases: Array<[string, string]> = [
      ['aciklama', 'isinAciklamasi'],
      ['onayaSunulanTarih', 'onayTarihi']
    ]
    for (const [alias, canonical] of candidateAliases) {
      const aliasVal = (resolvedResult as Record<string, unknown>)[alias]
      const canonicalVal = (resolvedResult as Record<string, unknown>)[canonical]
      if (aliasVal !== undefined && aliasVal === canonicalVal) {
        delete (resolvedResult as Record<string, unknown>)[alias]
        aliasMap[alias] = canonical
      }
    }

    // Aynı veri tek kanonik anahtarda tutulur; eski erişimler
    // non-enumerable alias olarak çalışmaya devam eder.
    const aliasedResult = defineNonEnumerableAliases(
      resolvedResult as Record<string, unknown>,
      aliasMap,
    );

    // DocumentEngine.loadOrCreateDocument -> resolveDocument hidrasyonunun
    // personelId bazlı komisyon üyelerini çözebilmesi için canlı personel listesini
    // non-enumerable olarak iliştir (normalizeDocumentForStorage sırasında DB'ye yazılmaz).
    if (queryExecutor) {
      try {
        const masterPersonelRows = await queryExecutor(
          "SELECT id, ad_soyad, COALESCE(NULLIF(unvan, ''), NULLIF(gorev, ''), '') as unvan, gorev, telefon, eposta FROM TANIM_Personel ORDER BY id ASC",
          [],
        );
        if (Array.isArray(masterPersonelRows) && masterPersonelRows.length > 0) {
          Object.defineProperty(aliasedResult, "personelListesi", {
            value: masterPersonelRows,
            enumerable: false,
            configurable: true,
            writable: true,
          });
        }
      } catch {
        // Test mockları veya personel tablosu olmayan bağlamlar için sessizce devam et
      }
    }

    return aliasedResult as typeof resolvedResult;
  }
}
