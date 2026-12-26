import React from "react";
import { Money } from "@temin360/direct-procurement-core";
import { DocumentLayout } from "../../document/DocumentLayout";
import { EditableField } from "../../document/EditableField";
import { DateEditableField } from "../../document/ApprovalSignature";
import { SozlesmeyeDavetType } from "./SozlesmeyeDavet.schema";

interface SozlesmeyeDavetProps {
  data?: Partial<SozlesmeyeDavetType> & Record<string, any>;
  pageSize?: "A4" | "A3";
  orientation?: "portrait" | "landscape";
}

function parseNumericValue(raw: unknown): number {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : 0;
  const str = String(raw || "").trim();
  if (!str) return 0;
  const normalized = str.includes(",")
    ? str.replace(/\./g, "").replace(",", ".").replace(/[^0-9.-]/g, "")
    : str.replace(/[^0-9.-]/g, "");
  const n = parseFloat(normalized);
  return Number.isFinite(n) ? n : 0;
}

export function SozlesmeyeDavet({
  data = {},
  pageSize = "A4",
  orientation = "portrait",
}: SozlesmeyeDavetProps) {
  const winnerFirm = data.winnerFirm && typeof data.winnerFirm === "object"
    ? data.winnerFirm
    : null;
  const yuklenici = data.yukleniciFirma ||
    data.kazananFirma ||
    data.firmaUnvani ||
    data.firmaUnvan ||
    winnerFirm?.unvan ||
    "";
  const yukleniciAdresi = data.yukleniciAdresi ||
    data.firmaAdresi ||
    winnerFirm?.adres ||
    "";
  const yukleniciIlce = data.yukleniciIlce ||
    data.firmaIlce ||
    winnerFirm?.ilce ||
    "";
  const yukleniciIl = data.yukleniciIl ||
    data.firmaIl ||
    winnerFirm?.il ||
    "";

  const items = data.ihtiyacKalemleri || [];
  const rawGenelToplam = data.genelToplam ?? data.sozlesmeBedeli ?? "";
  const genelToplamNum = parseNumericValue(rawGenelToplam);

  let sozlesmeMoney: Money | null = null;
  if (rawGenelToplam !== "" && genelToplamNum > 0) {
    try {
      sozlesmeMoney = Money.fromDecimal(genelToplamNum);
    } catch {
      sozlesmeMoney = null;
    }
  }

  const formattedGenelToplam = sozlesmeMoney
    ? sozlesmeMoney.toTLString().replace(/\s*TL$/, "")
    : rawGenelToplam !== ""
      ? String(rawGenelToplam)
      : "";

  const pulBedeli: string = data.pulBedeli !== undefined && data.pulBedeli !== null && data.pulBedeli !== ""
    ? String(data.pulBedeli)
    : (sozlesmeMoney
      ? sozlesmeMoney.mulDecimal("0.00948").toTLString().replace(/\s*TL$/, "")
      : "");

  const kurumAdi = data.kurumAdi || "";
  const yetkiliAdi = data.baskanAdi ||
    data.onaylayanPersonelAdi ||
    data.harcamaYetkilisiAdi ||
    "";
  const yetkiliUnvan = data.baskanUnvan ||
    data.onaylayanPersonelUnvan ||
    data.harcamaYetkilisiUnvani ||
    "";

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
          fontSize: "11pt",
          color: "#000",
          fontFamily: "'Times New Roman', Times, serif",
          lineHeight: 1.5,
        }}
      >
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            marginBottom: "18px",
            fontSize: "11pt",
          }}
        >
          <tbody>
            <tr>
              <td style={{ padding: "2px 0" }}>
                Sayı&nbsp;&nbsp;:{" "}
                <EditableField
                  name="evrakSayisi"
                  value={data.evrakSayisi}
                  placeholder="Evrak Sayısı"
                />
              </td>
              <td style={{ textAlign: "right", padding: "2px 0" }}>
                <DateEditableField
                  name="dosyaTarihi"
                  value={data.dosyaTarihi || data.tarih}
                  placeholder="GG/AA/YYYY"
                />
              </td>
            </tr>
            <tr>
              <td colSpan={2} style={{ padding: "2px 0" }}>
                Konu&nbsp;&nbsp;: Sözleşmeye Davet
              </td>
            </tr>
          </tbody>
        </table>

        <div
          style={{
            textAlign: "center",
            margin: "32px 0 28px 0",
            fontSize: "11pt",
            lineHeight: 1.5,
          }}
        >
          Sayın,{" "}
          <EditableField
            name="yukleniciFirma"
            value={yuklenici}
            placeholder="Yüklenici Firma"
          />
          {yukleniciAdresi && (
            <div>
              <EditableField
                name="yukleniciAdresi"
                value={yukleniciAdresi}
                placeholder="Adres"
              />
            </div>
          )}
          {(yukleniciIlce || yukleniciIl) && (
            <div>
              {yukleniciIlce ? `${yukleniciIlce} ` : ""}
              {yukleniciIl || ""}
            </div>
          )}
        </div>

        <div style={{ marginBottom: "18px", fontSize: "11pt" }}>
          İlgi: Bila tarihli teklifiniz.
        </div>

        <div
          style={{
            textAlign: "justify",
            marginBottom: "24px",
            lineHeight: 1.6,
            fontSize: "11pt",
          }}
        >
          <div style={{ textIndent: "30px" }}>
            {kurumAdi ? `${kurumAdi} ` : ""}
            <EditableField
              name="dosyaKonusu"
              value={data.dosyaKonusu ?? data.isinAdi}
              placeholder="İşin Konusu"
            />{" "}
            uhdenizde kalmıştır.
          </div>
          <div>
            Yasal yükümlülükleri yerine getirmek suretiyle işe ilişkin
            sözleşmeyi imzalamanız gerekmektedir.
          </div>
          <div>Bilgilerinizi ve gereğini rica ederim.</div>
        </div>

        <div
          style={{
            width: "100%",
            marginBottom: "40px",
            display: "flex",
            justifyContent: "flex-end",
          }}
        >
          <div
            style={{ minWidth: "220px", textAlign: "center", lineHeight: 1.4 }}
          >
            <div>
              <EditableField
                name="baskanAdi"
                value={yetkiliAdi}
                placeholder="Ad Soyad"
              />
            </div>
            <div>
              <EditableField
                name="baskanUnvan"
                value={yetkiliUnvan}
                placeholder="Ünvan"
              />
            </div>
          </div>
        </div>

        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            marginBottom: "48px",
            fontSize: "10pt",
          }}
        >
          <thead>
            <tr>
              <th
                style={{
                  border: "1px solid #000",
                  padding: "5px 6px",
                  width: "8%",
                  textAlign: "center",
                  fontWeight: "normal",
                }}
              >
                Sıra<br />No
              </th>
              <th
                style={{
                  border: "1px solid #000",
                  padding: "5px 6px",
                  textAlign: "center",
                  fontWeight: "normal",
                }}
              >
                Malın / İşin Adı
              </th>
              <th
                style={{
                  border: "1px solid #000",
                  padding: "5px 6px",
                  width: "12%",
                  textAlign: "center",
                  fontWeight: "normal",
                }}
              >
                Miktar
              </th>
              <th
                style={{
                  border: "1px solid #000",
                  padding: "5px 6px",
                  width: "12%",
                  textAlign: "center",
                  fontWeight: "normal",
                }}
              >
                Birim
              </th>
              <th
                style={{
                  border: "1px solid #000",
                  padding: "5px 6px",
                  width: "16%",
                  textAlign: "center",
                  fontWeight: "normal",
                }}
              >
                Birim Fiyat
              </th>
              <th
                style={{
                  border: "1px solid #000",
                  padding: "5px 6px",
                  width: "16%",
                  textAlign: "center",
                  fontWeight: "normal",
                }}
              >
                Tutar
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item: any, idx: number) => (
              <tr key={idx}>
                <td
                  style={{
                    border: "1px solid #000",
                    padding: "4px 6px",
                    textAlign: "center",
                  }}
                >
                  {item.siraNo || idx + 1}
                </td>
                <td style={{ border: "1px solid #000", padding: "4px 6px" }}>
                  {item.malzemeAdi || item.kalem_adi || item.aciklama || ""}
                </td>
                <td
                  style={{
                    border: "1px solid #000",
                    padding: "4px 6px",
                    textAlign: "right",
                  }}
                >
                  {item.miktar ?? ""}
                </td>
                <td
                  style={{
                    border: "1px solid #000",
                    padding: "4px 6px",
                    textAlign: "center",
                  }}
                >
                  {item.birimi || item.birim || ""}
                </td>
                <td
                  style={{
                    border: "1px solid #000",
                    padding: "4px 6px",
                    textAlign: "right",
                  }}
                >
                  {item.enDusukFiyat || item.birimFiyat || ""}
                </td>
                <td
                  style={{
                    border: "1px solid #000",
                    padding: "4px 6px",
                    textAlign: "right",
                  }}
                >
                  {item.toplamBedel || item.toplamTutar || ""}
                </td>
              </tr>
            ))}
            <tr>
              <td
                colSpan={5}
                style={{
                  border: "1px solid #000",
                  padding: "4px 6px",
                  textAlign: "right",
                }}
              >
                Genel Toplam(KDV Hariç)
              </td>
              <td
                style={{
                  border: "1px solid #000",
                  padding: "4px 6px",
                  textAlign: "right",
                }}
              >
                <EditableField
                  name="genelToplam"
                  value={formattedGenelToplam}
                  placeholder=""
                />
              </td>
            </tr>
          </tbody>
        </table>

        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: "11pt",
          }}
        >
          <tbody>
            <tr>
              <td style={{ padding: "3px 0" }}>
                Sözleşme Bedeli: &nbsp;
                <span style={{ paddingLeft: "100px" }}>
                  <EditableField
                    name="sozlesmeBedeli"
                    value={formattedGenelToplam}
                    placeholder="0,00"
                  />{" "}
                  TL
                </span>
              </td>
            </tr>
            <tr>
              <td style={{ padding: "3px 0" }}>
                Sözleşme Pul Bedeli %0,948 &nbsp; :{" "}
                <span style={{ paddingLeft: "20px" }}>
                  <EditableField
                    name="pulBedeli"
                    value={pulBedeli}
                    placeholder="0,00"
                  />{" "}
                  TL
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </DocumentLayout>
  );
}
