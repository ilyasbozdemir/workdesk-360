import React from "react";
import { EditableField } from "../../../document/EditableField";
import { useTemplateEdit } from "../../../document/TemplateEditContext";
import { buildMergedPersonelList } from "../../../document/ApprovalSignature";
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
  const { isEditing, personelListesi, data } = useTemplateEdit();
  const personelList = buildMergedPersonelList(personelListesi, data);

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
          const pid = Number(uye.personelId ?? uye.personel_id ?? uye.id ?? 0);
          const matched = personelList.find(
            (p: any) =>
              (Number.isFinite(pid) && pid > 0 && Number(p.id) === pid) ||
              (p.ad_soyad &&
                normalizePersonelLookupKey(p.ad_soyad) === memberKey),
          );

          const resolvedMemberUnvan = sanitizeCommissionMemberUnvan(
            uye.unvan || uye.personel_unvan,
            matched?.unvan || (matched as any)?.gorev,
          );

          return (
            <div
              key={idx}
              title={
                isEditing
                  ? "Bu personel Komisyon Yönetimi'nden gelmektedir."
                  : undefined
              }
              style={{
                width: `${Math.max(18, Math.min(30, 90 / (displayKomisyon.length || 1)))}%`,
                minWidth: "120px",
                padding: "5px",
                fontSize: "9pt",
                lineHeight: 1.35,
              }}
            >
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
