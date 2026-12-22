import React from "react";
import { DocumentLayout } from "../../document/DocumentLayout";
import { EditableField } from "../../document/EditableField";
import type { DagitimCizelgesiType } from "./DagitimCizelgesi.schema";
import { useDagitimCizelgesi } from "./DagitimCizelgesi.hook";

interface DagitimCizelgesiProps {
  data?: Partial<DagitimCizelgesiType> & Record<string, any>;
  pageSize?: "A4" | "A3";
  orientation?: "portrait" | "landscape";
}

const headerCellStyle: React.CSSProperties = {
  border: "1px solid #000",
  padding: "8px 6px",
  textAlign: "center",
  verticalAlign: "middle",
  fontWeight: "bold",
  fontSize: "10pt",
  lineHeight: 1.3,
};

const bodyCellStyle: React.CSSProperties = {
  border: "1px solid #000",
  height: "90px",
  padding: "6px",
  textAlign: "center",
  verticalAlign: "middle",
  fontSize: "10pt",
};

export function DagitimCizelgesi({
  data = {},
  pageSize = "A4",
  orientation = "portrait",
}: DagitimCizelgesiProps) {
  const { resolvedIsinAdi, defaultTeslimBeyanMetni, rows } =
    useDagitimCizelgesi(data);

  return (
    <DocumentLayout
      data={data}
      title="PİYASA ARAŞTIRMA VE TEKLİF MEKTUBU DAĞITIM ÇİZELGESİ"
      pageSize={pageSize}
      orientation={orientation}
    >
      <div
        style={{
          fontFamily: '"Times New Roman", Times, serif',
          fontSize: "11pt",
          color: "#000",
        }}
      >
        <h4
          style={{
            textAlign: "center",
            fontWeight: "normal",
            fontSize: "13pt",
            margin: "12px 0 18px 0",
            letterSpacing: "0.3px",
            textTransform: "uppercase",
          }}
        >
          <EditableField
            name="belgeBasligi"
            value={
              data.belgeBasligi ||
              "PİYASA ARAŞTIRMA VE TEKLİF MEKTUBU DAĞITIM ÇİZELGESİ"
            }
          />
        </h4>

        <div
          style={{
            marginBottom: "10px",
            fontSize: "11pt",
            lineHeight: 1.4,
          }}
        >
          <span style={{ fontWeight: "bold" }}>İŞİN ADI: </span>
          <EditableField
            name="isinAdi"
            value={resolvedIsinAdi}
            placeholder="İşin adını giriniz"
          />
        </div>

        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            tableLayout: "fixed",
          }}
        >
          <thead>
            <tr>
              <th style={{ ...headerCellStyle, width: "9%" }}>SIRA</th>
              <th style={{ ...headerCellStyle, width: "26%" }}>
                İMZA-KAŞE
                <br />
                PİYASA ARAŞTIRMA EVRAĞI
              </th>
              <th style={{ ...headerCellStyle, width: "19.5%" }}>
                EVRAK
                <br />
                VERİLİŞ TARİHİ
              </th>
              <th style={{ ...headerCellStyle, width: "19.5%" }}>
                EVRAK
                <br />
                ALINIŞ TARİHİ
              </th>
              <th style={{ ...headerCellStyle, width: "26%" }}>
                İMZA–KAŞE
                <br />
                TEKLİF MEKTUBU EVRAĞI
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => (
              <tr key={`dagitim-satir-${row.siraNo}-${idx}`}>
                <td style={{ ...bodyCellStyle, fontWeight: "normal" }}>
                  {row.siraNo}
                </td>
                <td style={bodyCellStyle}>
                  <EditableField
                    name={`satirlar.${idx}.piyasaArastirmaImzaKase`}
                    value={row.piyasaArastirmaImzaKase || row.firmaAdi || ""}
                    multiline
                  />
                </td>
                <td style={bodyCellStyle}>
                  <EditableField
                    name={`satirlar.${idx}.evrakVerilisTarihi`}
                    value={row.evrakVerilisTarihi || ""}
                  />
                </td>
                <td style={bodyCellStyle}>
                  <EditableField
                    name={`satirlar.${idx}.evrakAlinisTarihi`}
                    value={row.evrakAlinisTarihi || ""}
                  />
                </td>
                <td style={bodyCellStyle}>
                  <EditableField
                    name={`satirlar.${idx}.teklifMektubuImzaKase`}
                    value={row.teklifMektubuImzaKase || ""}
                    multiline
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div
          style={{
            marginTop: "24px",
            marginLeft: "40px",
            fontSize: "11pt",
            lineHeight: 1.5,
          }}
        >
          <EditableField
            name="teslimBeyanMetni"
            value={data.teslimBeyanMetni || defaultTeslimBeyanMetni}
            multiline
          />
        </div>
      </div>
    </DocumentLayout>
  );
}
