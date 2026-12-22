import React from "react";
import { DocumentLayout } from "../../document/DocumentLayout";
import { EditableField } from "../../document/EditableField";
import { DogrudanTeminSozlesmesiType } from "./DogrudanTeminSozlesmesi.schema";
import {
  SOZLESME_MADDE_COMPONENTS,
  SOZLESME_VARYANT_MADDELERI,
  type SozlesmeMaddeKey,
  type SozlesmeVaryanti,
} from "./sozlesme-maddeleri";

interface DogrudanTeminSozlesmesiProps {
  data?: Partial<DogrudanTeminSozlesmesiType> & Record<string, any>;
  varyant?: SozlesmeVaryanti;
  maddeler?: SozlesmeMaddeKey[];
  pageSize?: "A4" | "A3";
  orientation?: "portrait" | "landscape";
}

export function DogrudanTeminSozlesmesi({
  data = {},
  varyant,
  maddeler,
  pageSize = "A4",
  orientation = "portrait",
}: DogrudanTeminSozlesmesiProps) {
  const aktifVaryant: SozlesmeVaryanti =
    varyant || (data.sozlesmeTipi as SozlesmeVaryanti) || "normal";

  const rawMaddeler =
    (Array.isArray(maddeler) && maddeler.length > 0 ? maddeler : null) ||
    (Array.isArray(data.maddeler) && data.maddeler.length > 0
      ? (data.maddeler as SozlesmeMaddeKey[])
      : null) ||
    SOZLESME_VARYANT_MADDELERI[aktifVaryant] ||
    SOZLESME_VARYANT_MADDELERI.normal;

  const aktifMaddeler = rawMaddeler.filter(
    (key): key is SozlesmeMaddeKey => key in SOZLESME_MADDE_COMPONENTS
  );

  const sureUzatimiIndex = aktifMaddeler.indexOf("sureUzatimi");
  const sureUzatimiMaddeNo =
    sureUzatimiIndex >= 0 ? sureUzatimiIndex + 1 : undefined;

  const items = Array.isArray(data.ihtiyacKalemleri)
    ? data.ihtiyacKalemleri
    : [];
  const kalemSayisi = data.kalemSayisi || items.length || 1;
  const yuklenici = data.yukleniciFirma || data.firmaUnvan || "YÜKLENİCİ FİRMA";

  return (
    <DocumentLayout
      data={data as any}
      hideFooter={false}
      pageSize={pageSize}
      orientation={orientation}
      pageNumber={1}
      totalPages={1}
    >
      <div
        style={{
          width: "100%",
          fontSize: "10pt",
          color: "#000",
          fontFamily: "'Times New Roman', Times, serif",
          lineHeight: 1.45,
        }}
      >
        {/* TITLE */}
        <div
          style={{
            textAlign: "center",
            fontWeight: "bold",
            fontSize: "12pt",
            lineHeight: 1.4,
            marginBottom: "16px",
            textTransform: "uppercase",
          }}
        >
          {aktifVaryant === "alternatif" ? (
            <>
              {kalemSayisi} kalem{" "}
              <EditableField
                name="isinAdi"
                value={data.isinAdi || data.dosyaKonusu}
                placeholder="İşin Adı"
              />{" "}
              İŞİNE AİT SÖZLEŞME
            </>
          ) : (
            <>
              DOĞRUDAN TEMİN USULÜ İLE YAPILACAK
              <br />
              <EditableField
                name="isinAdi"
                value={data.isinAdi || data.dosyaKonusu}
                placeholder="İşin Adı"
              />{" "}
              İŞİNE AİT SÖZLEŞME
            </>
          )}
        </div>

        {/* Dynamic Clauses */}
        {aktifMaddeler.map((maddeKey, index) => {
          const MaddeComponent = SOZLESME_MADDE_COMPONENTS[maddeKey];
          return (
            <MaddeComponent
              key={maddeKey}
              maddeNo={index + 1}
              toplamMadde={aktifMaddeler.length}
              sureUzatimiMaddeNo={sureUzatimiMaddeNo}
              varyant={aktifVaryant}
              data={data}
            />
          );
        })}

        {/* Signatures */}
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            marginTop: aktifVaryant === "alternatif" ? "40px" : "24px",
            pageBreakInside: "avoid",
          }}
        >
          <tbody>
            <tr>
              <td
                style={{
                  width: "50%",
                  textAlign: "center",
                  verticalAlign: "top",
                  padding: "10px",
                }}
              >
                <div
                  style={{
                    fontWeight: "bold",
                    textTransform: "uppercase",
                    marginBottom: "20px",
                  }}
                >
                  İDARE
                </div>
                <div style={{ fontWeight: "bold" }}>
                  <EditableField
                    name="baskanAdi"
                    value={data.baskanAdi || data.onaylayanPersonelAdi}
                    placeholder="Ad Soyad"
                  />
                </div>
                <div style={{ fontSize: "9pt", color: "#444" }}>
                  <EditableField
                    name="baskanUnvan"
                    value={
                      data.baskanUnvan ||
                      data.onaylayanPersonelUnvan ||
                      "Harcama Yetkilisi"
                    }
                    placeholder="Ünvan"
                  />
                </div>
              </td>
              <td
                style={{
                  width: "50%",
                  textAlign: "center",
                  verticalAlign: "top",
                  padding: "10px",
                }}
              >
                <div
                  style={{
                    fontWeight: "bold",
                    textTransform: "uppercase",
                    marginBottom: "20px",
                  }}
                >
                  YÜKLENİCİ
                </div>
                <div style={{ fontWeight: "bold" }}>
                  <EditableField
                    name="yukleniciFirma"
                    value={yuklenici}
                    placeholder="Yüklenici Firma"
                  />
                </div>
                <div style={{ fontSize: "9pt", color: "#444" }}>
                  Kaşe / İmza
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </DocumentLayout>
  );
}
