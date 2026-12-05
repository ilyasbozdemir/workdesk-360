import React from "react";
import { EditableField } from "../../../document/EditableField";
import { useTemplateEdit } from "../../../document/TemplateEditContext";
import {
  buildMergedPersonelList,
  cleanPersonelName,
} from "../../../document/ApprovalSignature";
import {
  normalizePersonelLookupKey,
  sanitizeCommissionMemberUnvan,
} from "../../../services/commissionResolver";

interface PiyasaFiyatGorevlilerProps {
  displayKomisyon: any[];
  showTitle?: boolean;
  title?: string;
}

export const PiyasaFiyatGorevliler: React.FC<PiyasaFiyatGorevlilerProps> = ({
  displayKomisyon,
  showTitle = true,
  title = "Piyasa Fiyat Araştırması Görevlisi / Görevlileri",
}) => {
  const { isEditing, onFieldChange, personelListesi, data } = useTemplateEdit();
  const personelList = buildMergedPersonelList(personelListesi, data);

  const handleSelectMember = (idx: number, val: string) => {
    if (!onFieldChange) return;
    const p = personelList.find(
      (item: any) => String(item.id || item.ad_soyad) === val,
    );
    const updated = displayKomisyon.map((u: any, i: number) => {
      if (i !== idx) return u;
      if (!p) return { ...u, adSoyad: "", ad_soyad: "", unvan: "" };
      const cName = cleanPersonelName(p.ad_soyad);
      const resolvedUnvan = sanitizeCommissionMemberUnvan(
        p.unvan || (p as any).gorev,
        u.unvan,
      );
      return {
        ...u,
        id: p.id,
        personelId: p.id,
        personel_id: p.id,
        adSoyad: cName,
        ad_soyad: cName,
        unvan: resolvedUnvan,
      };
    });
    onFieldChange("fiyatArastirmaGorevlileri", updated);
    onFieldChange("komisyon", updated);
    onFieldChange("fiyatKomisyonu", updated);
    onFieldChange("komisyonUyeleri", updated);
    onFieldChange("gorevlendirilenler", updated);
    // Varsa noktalı alan override'larını da temizle / güncelle
    onFieldChange(`komisyon.${idx}.adSoyad`, undefined);
    onFieldChange(`komisyon.${idx}.unvan`, undefined);
  };

  return (
    <div
      style={{
        marginTop: "15px",
        textAlign: "center",
        pageBreakInside: "avoid",
      }}
    >
      {showTitle && (
        <div
          style={{
            fontWeight: "bold",
            fontSize: "9.5pt",
            marginBottom: "15px",
          }}
        >
          {title}
        </div>
      )}

      <div
        style={{
          display: "flex",
          justifyContent: "space-around",
          flexWrap: "wrap",
          textAlign: "center",
        }}
      >
        {displayKomisyon.map((uye: any, idx: number) => {
          const memberName = uye.adSoyad || uye.ad_soyad || uye.ad || "";
          const memberKey = normalizePersonelLookupKey(memberName);
          const matched = personelList.find(
            (p: any) =>
              p.ad_soyad &&
              normalizePersonelLookupKey(p.ad_soyad) === memberKey,
          );
          const selectedValue = matched
            ? String(matched.id || matched.ad_soyad)
            : "";

          const resolvedMemberUnvan = sanitizeCommissionMemberUnvan(
            uye.unvan || uye.personel_unvan,
            matched?.unvan || (matched as any)?.gorev,
          );

          return (
            <div
              key={idx}
              style={{
                width: `${Math.max(18, Math.min(30, 90 / (displayKomisyon.length || 1)))}%`,
                minWidth: "120px",
                padding: "5px",
                fontSize: "9pt",
                lineHeight: 1.35,
              }}
            >
              {isEditing && personelList.length > 0 && (
                <div style={{ marginBottom: "3px" }}>
                  <select
                    value={selectedValue}
                    onChange={(e) =>
                      handleSelectMember(idx, e.target.value)}
                    style={{
                      fontSize: "7pt",
                      padding: "1px 4px",
                      borderRadius: "4px",
                      border: "1px solid #cbd5e1",
                      backgroundColor: "#f8fafc",
                      maxWidth: "150px",
                      cursor: "pointer",
                    }}
                    title="Kayıtlı personellerden görevli seçin"
                  >
                    <option value="">👤 Görevli Seç...</option>
                    {personelList.map((p: any, pIdx: number) => (
                      <option
                        key={p.id || pIdx}
                        value={String(p.id || p.ad_soyad)}
                      >
                        {p.label ||
                          `${p.ad_soyad}${p.unvan ? ` (${p.unvan})` : ""}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <span
                style={{ fontWeight: "bold", textTransform: "uppercase" }}
              >
                <EditableField
                  name={`komisyon.${idx}.adSoyad`}
                  value={memberName}
                  placeholder="Adı Soyadı"
                />
              </span>
              <br />
              <span>
                <EditableField
                  name={`komisyon.${idx}.unvan`}
                  value={resolvedMemberUnvan}
                  placeholder="Unvanı"
                />
              </span>
              {(uye.gorevi || uye.gorev) && (
                <div
                  style={{
                    fontSize: "8pt",
                    color: "#475569",
                    marginTop: "2px",
                  }}
                >
                  <EditableField
                    name={`komisyon.${idx}.gorevi`}
                    value={uye.gorevi || uye.gorev || ""}
                    placeholder="Görevi"
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
