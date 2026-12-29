import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, Info, Sparkles, User, Users } from "lucide-react";
import { YeniDosyaTabProps } from "../../../types";
import { resolveDefaultPersonnelWithSources } from "../../../yeni.config";
import { PersonnelSelectField } from "./PersonnelSelectField";
import { SonTeklifDateTimeField } from "./components/SonTeklifDateTimeField";
import {
  applyAutoPersonnelAssignments,
  DossierCommissionPersonnelContext,
  DossierPersonnelFieldKey,
  loadDossierCommissionPersonnelContext,
  mergePersonnelSourceMeta,
  parsePersonnelSourceMeta,
  PersonnelSourceMetaMap,
} from "../../../../../services/dossier/dossierPersonnelResolutionService";

export function SorumlularVeSurecTarihleriSection(
  props: YeniDosyaTabProps,
): React.JSX.Element {
  const {
    formData,
    setFormData,
    personeller = [],
    birimler = [],
    roller = [],
    showPersonelSearch,
    setShowPersonelSearch,
    personelSearchQuery = "",
    setPersonelSearchQuery,
    filteredPersoneller = [],
  } = props;

  const [assignMessage, setAssignMessage] = useState("");
  const [commissionCtx, setCommissionCtx] = useState<
    DossierCommissionPersonnelContext | null
  >(null);

  const sourceMeta: PersonnelSourceMetaMap = useMemo(
    () => parsePersonnelSourceMeta(formData.sablon_tercihleri),
    [formData.sablon_tercihleri],
  );

  const selectedBirim = useMemo(
    () => birimler.find((b) => b.id === formData.birim_id) || birimler[0] || null,
    [birimler, formData.birim_id],
  );

  const recommendedByField = useMemo(() => {
    const getRoleIds = (...kodlar: string[]): number[] =>
      roller
        .filter((r) => kodlar.includes(r.rol_kodu) && r.varsayilan_personel_id)
        .map((r) => Number(r.varsayilan_personel_id))
        .filter((id) => id > 0);

    const uniq = (ids: Array<number | null | undefined>): number[] =>
      Array.from(new Set(ids.filter((id): id is number => Boolean(id && id > 0))));

    return {
      hazirlayan_personel_id: uniq(getRoleIds("muhasebe", "hazirlayan")),
      talep_eden_personel_id: uniq(getRoleIds("talep_eden")),
      irtibat_yetkilisi_id: uniq([
        selectedBirim?.ilgili_personel_id,
        ...getRoleIds("irtibat", "ilgili_personel"),
      ]),
      onay_personel_id: uniq([
        selectedBirim?.harcama_yetkilisi_id,
        ...getRoleIds("harcama_yetkilisi", "onaylayan"),
      ]),
      sunan_personel_id: uniq([
        selectedBirim?.gerceklestirme_gorevlisi_id,
        ...getRoleIds("gerceklestirme_gorevlisi", "sunan_personel", "ihale_yetkilisi"),
      ]),
    };
  }, [roller, selectedBirim]);

  const roleConflictWarnings = useMemo(() => {
    const warnings: string[] = [];
    const onayId = formData.onay_personel_id ? Number(formData.onay_personel_id) : null;
    const sunanId = formData.sunan_personel_id ? Number(formData.sunan_personel_id) : null;
    const hazirlayanId = formData.hazirlayan_personel_id
      ? Number(formData.hazirlayan_personel_id)
      : null;

    if (onayId && sunanId && onayId === sunanId) {
      warnings.push(
        "Harcama Yetkilisi (Onaylayan) ile Gerçekleştirme Görevlisi (Sunan) aynı kişi olarak seçilmiş. 5018 sayılı Kanun ve görev ayrılığı gereği farklı kişiler olması önerilir.",
      );
    }
    if (onayId && hazirlayanId && onayId === hazirlayanId) {
      warnings.push(
        "Harcama Yetkilisi (Onaylayan) ile Dosyayı Hazırlayan (Muhasebe Yetkilisi) aynı kişi olarak seçilmiş. Süreç kontrolü için ayrı kişiler seçilmesi önerilir.",
      );
    }
    return warnings;
  }, [
    formData.onay_personel_id,
    formData.sunan_personel_id,
    formData.hazirlayan_personel_id,
  ]);

  useEffect(() => {
    let cancelled = false;
    loadDossierCommissionPersonnelContext(formData.id, personeller)
      .then((ctx) => {
        if (!cancelled) setCommissionCtx(ctx);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [formData.id, personeller.length]);

  const handleAutoAssignDefaults = (): void => {
    if (!personeller || personeller.length === 0) return;

    const selectedBirim = birimler.find((b) => b.id === formData.birim_id) ||
      birimler[0] || null;
    const resolved = resolveDefaultPersonnelWithSources(
      personeller,
      selectedBirim,
      roller,
    );

    const candidates = Object.entries(resolved.ids).reduce(
      (acc, [k, id]) => {
        const key = k as DossierPersonnelFieldKey;
        if (id && resolved.sources[key]) {
          acc[key] = {
            personelId: id,
            source: resolved.sources[key]!.source,
            sourceLabel: resolved.sources[key]!.sourceLabel,
          };
        }
        return acc;
      },
      {} as NonNullable<DossierCommissionPersonnelContext["candidates"]>,
    );

    const { nextIds, nextMeta, appliedFields, skippedLockedFields } =
      applyAutoPersonnelAssignments({
        currentFormData: formData,
        existingMeta: sourceMeta,
        candidates,
        overwriteUnlocked: true,
      });

    setFormData((prev) => ({
      ...prev,
      ...nextIds,
      sablon_tercihleri: mergePersonnelSourceMeta(
        prev.sablon_tercihleri,
        nextMeta,
      ),
    }));

    const note = skippedLockedFields.length > 0
      ? ` (${skippedLockedFields.length} manuel seçim korundu)`
      : "";
    setAssignMessage(
      appliedFields.length > 0
        ? `Kurum ve birim kayıtlarından ${appliedFields.length} yetkili aktarıldı${note}.`
        : `Aktarılacak yeni kurum/birim yetkili kaydı bulunamadı${note}.`,
    );
    setTimeout(() => setAssignMessage(""), 4000);
  };

  const handleAssignFromCommission = (): void => {
    if (!commissionCtx) return;

    const { nextIds, nextMeta, appliedFields, skippedLockedFields } =
      applyAutoPersonnelAssignments({
        currentFormData: formData,
        existingMeta: sourceMeta,
        candidates: commissionCtx.candidates,
        overwriteUnlocked: true,
      });

    setFormData((prev) => ({
      ...prev,
      ...nextIds,
      sablon_tercihleri: mergePersonnelSourceMeta(
        prev.sablon_tercihleri,
        nextMeta,
      ),
    }));

    const note = skippedLockedFields.length > 0
      ? ` (${skippedLockedFields.length} manuel seçim korundu)`
      : "";
    setAssignMessage(
      appliedFields.length > 0
        ? `Komisyon kayıtlarından ${appliedFields.length} uygun görevli aktarıldı${note}.`
        : `Komisyon kayıtlarında açık görev eşleşmesi bulunan yeni yetkili yok${note}.`,
    );
    setTimeout(() => setAssignMessage(""), 4000);
  };

  const handleSelectField = (
    field: DossierPersonnelFieldKey,
    id: number | null,
  ): void => {
    const nextMeta: PersonnelSourceMetaMap = {
      [field]: id
        ? {
          source: "manuel",
          sourceLabel: "Manuel olarak seçildi",
          lockedByManual: true,
        }
        : {
          source: "yok",
          sourceLabel: "",
          lockedByManual: false,
        },
    };

    setFormData((prev) => ({
      ...prev,
      [field]: id,
      sablon_tercihleri: mergePersonnelSourceMeta(
        prev.sablon_tercihleri,
        nextMeta,
      ),
    }));
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <User className="text-blue-500 w-5 h-5" />
          <h2 className="text-base font-bold text-slate-800 dark:text-white">
            Yetkililer, Süreç Tarihleri ve İdari Kayıtlar
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAssignFromCommission}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-600 dark:hover:text-white border border-emerald-200 dark:border-emerald-800/60 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs"
            title="Komisyon kayıtlarında açıkça tanımlı görevlileri (manuel seçimleri ezmeden) aktar"
          >
            <Users size={13} />
            Komisyondan Uygun Görevleri Aktar
          </button>

          <button
            type="button"
            onClick={handleAutoAssignDefaults}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-600 text-blue-600 hover:text-white dark:bg-blue-950/40 dark:text-blue-300 dark:hover:bg-blue-600 dark:hover:text-white border border-blue-200 dark:border-blue-800/60 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-xs"
            title="Kurum ve birim varsayılan yetkili personellerini (manuel seçimleri ezmeden) aktar"
          >
            <Sparkles size={13} />
            Kurum Varsayılan Yetkililerini Yükle
          </button>
        </div>
      </div>

      {assignMessage && (
        <div className="flex items-center gap-2 p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/40 rounded-xl text-xs text-emerald-800 dark:text-emerald-300 animate-in fade-in duration-200">
          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>{assignMessage}</span>
        </div>
      )}

      <div className="flex items-start gap-3 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/50 p-4 rounded-xl text-xs text-blue-700 dark:text-blue-300">
        <Info className="w-5 h-5 shrink-0 text-blue-500 dark:text-blue-400 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold">
            Yetkili Personel, Kaynak İzleme &amp; Görev Ayrılığı
          </p>
          <p className="leading-relaxed opacity-90">
            Her personel alanının hangi kaynaktan getirildiği rozetlerle
            gösterilir. Manuel seçtiğiniz personeller sonraki otomatik
            aktarımlarda ezilmez.
          </p>
        </div>
      </div>

      {roleConflictWarnings.length > 0 && (
        <div className="flex items-start gap-3 bg-amber-50 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/60 p-3.5 rounded-xl text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold">Görev Ayrılığı Uyarısı (Tebliğ 40666)</p>
            {roleConflictWarnings.map((warning, idx) => (
              <p key={idx} className="leading-relaxed opacity-90">
                {warning}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* 1. DOSYA & İLETİŞİM SORUMLULARI */}
      <div className="space-y-3">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          1. Dosya &amp; İletişim Sorumluları
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <PersonnelSelectField
            label="Dosyayı Hazırlayan Personel"
            helperText="Eşleşme: Muhasebe Yetkilisi / Hazırlayan"
            selectedPersonelId={formData.hazirlayan_personel_id}
            onSelect={(id) => handleSelectField("hazirlayan_personel_id", id)}
            isOpen={showPersonelSearch === "hazirlayan"}
            onToggleOpen={() =>
              setShowPersonelSearch?.(
                showPersonelSearch === "hazirlayan" ? null : "hazirlayan",
              )}
            onClose={() => setShowPersonelSearch?.(null)}
            searchQuery={personelSearchQuery}
            onSearchChange={(q) => setPersonelSearchQuery?.(q)}
            personeller={personeller}
            filteredPersoneller={filteredPersoneller}
            placeholder="Muhasebe / Hazırlayan Seçin..."
            sourceLabel={sourceMeta.hazirlayan_personel_id?.sourceLabel}
            isManualLocked={Boolean(
              sourceMeta.hazirlayan_personel_id?.lockedByManual,
            )}
            recommendedPersonelIds={recommendedByField.hazirlayan_personel_id}
            recommendedBadgeText="Muhasebe / Hazırlayan"
            recommendedBadgeClass="text-emerald-600 dark:text-emerald-400"
          />

          <PersonnelSelectField
            label="Talep Eden Personel"
            helperText="Eşleşme: Talep Eden Birim Personeli"
            selectedPersonelId={formData.talep_eden_personel_id}
            onSelect={(id) => handleSelectField("talep_eden_personel_id", id)}
            isOpen={showPersonelSearch === "talep_eden"}
            onToggleOpen={() =>
              setShowPersonelSearch?.(
                showPersonelSearch === "talep_eden" ? null : "talep_eden",
              )}
            onClose={() => setShowPersonelSearch?.(null)}
            searchQuery={personelSearchQuery}
            onSearchChange={(q) => setPersonelSearchQuery?.(q)}
            personeller={personeller}
            filteredPersoneller={filteredPersoneller}
            placeholder="Talep Eden Seçin..."
            sourceLabel={sourceMeta.talep_eden_personel_id?.sourceLabel}
            isManualLocked={Boolean(
              sourceMeta.talep_eden_personel_id?.lockedByManual,
            )}
            recommendedPersonelIds={recommendedByField.talep_eden_personel_id}
            recommendedBadgeText="Talep Eden"
            recommendedBadgeClass="text-sky-600 dark:text-sky-400"
          />

          <PersonnelSelectField
            label="İrtibat Yetkilisi"
            helperText="Eşleşme: Birim İlgili Personeli / İrtibat"
            selectedPersonelId={formData.irtibat_yetkilisi_id}
            onSelect={(id) => handleSelectField("irtibat_yetkilisi_id", id)}
            isOpen={showPersonelSearch === "irtibat"}
            onToggleOpen={() =>
              setShowPersonelSearch?.(
                showPersonelSearch === "irtibat" ? null : "irtibat",
              )}
            onClose={() => setShowPersonelSearch?.(null)}
            searchQuery={personelSearchQuery}
            onSearchChange={(q) => setPersonelSearchQuery?.(q)}
            personeller={personeller}
            filteredPersoneller={filteredPersoneller}
            placeholder="İrtibat Yetkilisi Seçin..."
            sourceLabel={sourceMeta.irtibat_yetkilisi_id?.sourceLabel}
            isManualLocked={Boolean(
              sourceMeta.irtibat_yetkilisi_id?.lockedByManual,
            )}
            recommendedPersonelIds={recommendedByField.irtibat_yetkilisi_id}
            recommendedBadgeText="İrtibat"
            recommendedBadgeClass="text-slate-600 dark:text-slate-400"
          />
        </div>
      </div>

      {/* 2. MALİ & İDARİ YETKİLİLER */}
      <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          2. Mali &amp; İdari Yetkililer
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <PersonnelSelectField
            label="Harcama Yetkilisi (Onaylayan)"
            helperText="Eşleşme: Birim/Kurum Harcama Yetkilisi · Onaylayan Makam"
            selectedPersonelId={formData.onay_personel_id}
            onSelect={(id) => handleSelectField("onay_personel_id", id)}
            isOpen={showPersonelSearch === "onay"}
            onToggleOpen={() =>
              setShowPersonelSearch?.(
                showPersonelSearch === "onay" ? null : "onay",
              )}
            onClose={() => setShowPersonelSearch?.(null)}
            searchQuery={personelSearchQuery}
            onSearchChange={(q) => setPersonelSearchQuery?.(q)}
            personeller={personeller}
            filteredPersoneller={filteredPersoneller}
            placeholder="Harcama Yetkilisi Seçin..."
            sourceLabel={sourceMeta.onay_personel_id?.sourceLabel}
            isManualLocked={Boolean(
              sourceMeta.onay_personel_id?.lockedByManual,
            )}
            isHarcamaYetkilisiField
            recommendedPersonelIds={recommendedByField.onay_personel_id}
            recommendedBadgeText="Harcama Yetkilisi"
            recommendedBadgeClass="text-amber-600 dark:text-amber-400"
          />

          <PersonnelSelectField
            label="Gerçekleştirme Görevlisi (Sunan)"
            helperText="Eşleşme: Birim/Kurum Gerçekleştirme Görevlisi · Süreç Sunan"
            selectedPersonelId={formData.sunan_personel_id}
            onSelect={(id) => handleSelectField("sunan_personel_id", id)}
            isOpen={showPersonelSearch === "sunan"}
            onToggleOpen={() =>
              setShowPersonelSearch?.(
                showPersonelSearch === "sunan" ? null : "sunan",
              )}
            onClose={() => setShowPersonelSearch?.(null)}
            searchQuery={personelSearchQuery}
            onSearchChange={(q) => setPersonelSearchQuery?.(q)}
            personeller={personeller}
            filteredPersoneller={filteredPersoneller}
            placeholder="Gerçekleştirme Görevlisi Seçin..."
            badgeText="★ Gerçekleştirme"
            badgeClass="bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400"
            sourceLabel={sourceMeta.sunan_personel_id?.sourceLabel}
            isManualLocked={Boolean(
              sourceMeta.sunan_personel_id?.lockedByManual,
            )}
            recommendedPersonelIds={recommendedByField.sunan_personel_id}
            recommendedBadgeText="Gerçekleştirme"
            recommendedBadgeClass="text-purple-600 dark:text-purple-400"
          />
        </div>
      </div>

      {/* 3. KOMİSYON BAĞLANTILARI & SÜREÇ TARİHLERİ */}
      <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          3. Komisyon Bağlantıları &amp; Süreç Tarihleri
        </h3>

        {commissionCtx && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  Piyasa Fiyat Araştırması Görevlileri
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300">
                  {commissionCtx.piyasaSummary.count} Görevli
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {commissionCtx.piyasaSummary.members.length > 0
                  ? `Görevliler: ${commissionCtx.piyasaSummary.members
                      .map((m) => m.adSoyad)
                      .filter(Boolean)
                      .join(", ")}`
                  : "Henüz araştırma görevlisi tanımlı değil"}
                {!commissionCtx.hasDossierCommissionRows &&
                  " (Kurumsal şablon)"}
              </p>
            </div>

            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700 dark:text-slate-200">
                  Muayene ve Kabul Komisyonu
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300">
                  {commissionCtx.muayeneSummary.count} Üye
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {commissionCtx.muayeneSummary.baskanName
                  ? `Başkan: ${commissionCtx.muayeneSummary.baskanName}`
                  : "Başkan tanımlı değil"}
                {!commissionCtx.hasDossierCommissionRows &&
                  " (Kurumsal şablon)"}
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <SonTeklifDateTimeField
            value={formData.son_teklif_verme_tarihi}
            onChange={(nextVal) =>
              setFormData((prev) => ({
                ...prev,
                son_teklif_verme_tarihi: nextVal,
              }))
            }
            inputClassName="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800 dark:text-slate-200 font-semibold"
          />

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">
              Tahmini İşi Bitiş / Teslim Tarihi
            </label>
            <input
              type="date"
              value={formData.teslim_tarihi || ""}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  teslim_tarihi: e.target.value,
                })}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-800 dark:text-slate-200 font-semibold"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
