import React from "react";
import { DocumentLayout } from "../../document/DocumentLayout";
import { EditableField } from "../../document/EditableField";
import { DateEditableField } from "../../document/ApprovalSignature";
import { TableRowSplitDivider } from "../../document/TableRowSplitDivider";
import { BirimFiyatCetveliType } from "./BirimFiyatCetveli.schema";
import { useBirimFiyatCetveli } from "./BirimFiyatCetveli.hook";

interface BirimFiyatCetveliProps {
  data?: Partial<BirimFiyatCetveliType> & Record<string, any>;
  pageSize?: "A4" | "A3";
  orientation?: "portrait" | "landscape";
}

export function BirimFiyatCetveli({
  data = {},
  pageSize = "A4",
  orientation = "portrait",
}: BirimFiyatCetveliProps) {
  const {
    items,
    tableFontSize,
    resolvedDate,
    resolvedTime,
    firstPageLimit,
    isMultiPage,
    page1Items,
    page2Items,
    formatMoney,
  } = useBirimFiyatCetveli(data);

  const renderHeaderAndMeta = () => (
    <>
      <div
        style={{
          textAlign: "center",
          fontWeight: "bold",
          fontSize: "12pt",
          margin: "4px 0 12px 0",
          textTransform: "uppercase",
          letterSpacing: "0.4px",
        }}
      >
        BİRİM FİYAT TEKLİF CETVELİ
      </div>

      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          marginBottom: "12px",
          fontSize: "10pt",
        }}
      >
        <tbody>
          <tr>
            <td
              style={{ width: "185px", fontWeight: "bold", padding: "3px 4px" }}
            >
              İdarenin Adı
            </td>
            <td style={{ width: "10px", padding: "3px 2px" }}>:</td>
            <td style={{ padding: "3px 4px" }}>
              <EditableField
                name="idareAdi"
                value={data.idareAdi || data.kurumAdi || ""}
                placeholder="İdarenin Adı"
              />
            </td>
          </tr>
          <tr>
            <td style={{ fontWeight: "bold", padding: "3px 4px" }}>
              Doğrudan Temin Numarası
            </td>
            <td style={{ padding: "3px 2px" }}>:</td>
            <td style={{ padding: "3px 4px" }}>
              <EditableField
                name="dogrudanTeminNo"
                value={data.dogrudanTeminNo || data.teminNo || data.dosyaNo ||
                  ""}
                placeholder="Doğrudan Temin No"
              />
            </td>
          </tr>
          <tr>
            <td style={{ fontWeight: "bold", padding: "3px 4px" }}>İşin Adı</td>
            <td style={{ padding: "3px 2px" }}>:</td>
            <td style={{ padding: "3px 4px" }}>
              <EditableField
                name="isinAdi"
                value={data.isinAdi || data.dosyaKonusu || ""}
                placeholder="İşin Adı"
              />
            </td>
          </tr>
          <tr>
            <td style={{ fontWeight: "bold", padding: "3px 4px" }}>
              Son Teklif Verme Tarihi
            </td>
            <td style={{ padding: "3px 2px" }}>:</td>
            <td style={{ padding: "3px 4px" }}>
              <DateEditableField
                name="sonTeklifVermeTarihi"
                value={resolvedDate}
                placeholder="GG/AA/YYYY"
              />
            </td>
          </tr>
          <tr>
            <td style={{ fontWeight: "bold", padding: "3px 4px" }}>
              Son Teklif Verme Saati
            </td>
            <td style={{ padding: "3px 2px" }}>:</td>
            <td style={{ padding: "3px 4px" }}>
              <EditableField
                name="sonTeklifVermeSaati"
                value={resolvedTime}
                placeholder="HH:MM"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </>
  );

  const renderTable = (
    tableItems: typeof items,
    startIndex = 0,
    showTotals = true,
  ) => (
    <table
      style={{
        width: "100%",
        borderCollapse: "collapse",
        marginTop: "6px",
        marginBottom: "10px",
        fontSize: tableFontSize,
      }}
    >
      <thead>
        <tr>
          <th
            style={{
              border: "1px solid #000",
              padding: "5px 6px",
              width: "7%",
              textAlign: "center",
              fontWeight: "bold",
            }}
          >
            Sıra No
          </th>
          <th
            style={{
              border: "1px solid #000",
              padding: "5px 6px",
              width: "35%",
              textAlign: "center",
              fontWeight: "bold",
            }}
          >
            Mal/Hizmet Kaleminin Adı ve Kısa Açıklaması
          </th>
          <th
            style={{
              border: "1px solid #000",
              padding: "5px 6px",
              width: "18%",
              textAlign: "center",
              fontWeight: "bold",
            }}
          >
            Özelliği
          </th>
          <th
            style={{
              border: "1px solid #000",
              padding: "5px 6px",
              width: "9%",
              textAlign: "center",
              fontWeight: "bold",
            }}
          >
            Birimi
          </th>
          <th
            style={{
              border: "1px solid #000",
              padding: "5px 6px",
              width: "9%",
              textAlign: "center",
              fontWeight: "bold",
            }}
          >
            Miktarı
          </th>
          <th
            style={{
              border: "1px solid #000",
              padding: "5px 6px",
              width: "11%",
              textAlign: "center",
              fontWeight: "bold",
            }}
          >
            Birim Fiyat
          </th>
          <th
            style={{
              border: "1px solid #000",
              padding: "5px 6px",
              width: "11%",
              textAlign: "center",
              fontWeight: "bold",
            }}
          >
            Tutarı
          </th>
        </tr>
      </thead>
      <tbody>
        {tableItems.length > 0
          ? (
            tableItems.map((item, idx) => {
              const rowNum = startIndex + idx + 1;
              const birimFiyatText = formatMoney(item.birimFiyat);
              const tutarText = formatMoney(item.tutar);
              return (
                <React.Fragment key={idx}>
                  <tr>
                    <td
                      style={{
                        border: "1px solid #000",
                        padding: "5px 6px",
                        textAlign: "center",
                      }}
                    >
                      {rowNum}
                    </td>
                    <td
                      style={{
                        border: "1px solid #000",
                        padding: "5px 6px",
                        textAlign: "left",
                      }}
                    >
                      {item.malzemeAdi}
                    </td>
                    <td
                      style={{
                        border: "1px solid #000",
                        padding: "5px 6px",
                        textAlign: "left",
                      }}
                    >
                      {item.ozelligi || ""}
                    </td>
                    <td
                      style={{
                        border: "1px solid #000",
                        padding: "5px 6px",
                        textAlign: "center",
                      }}
                    >
                      {item.birimi || "Adet"}
                    </td>
                    <td
                      style={{
                        border: "1px solid #000",
                        padding: "5px 6px",
                        textAlign: "right",
                      }}
                    >
                      {item.miktar}
                    </td>
                    <td
                      style={{
                        border: "1px solid #000",
                        padding: "5px 6px",
                        textAlign: "right",
                      }}
                    >
                      {birimFiyatText}
                    </td>
                    <td
                      style={{
                        border: "1px solid #000",
                        padding: "5px 6px",
                        height: "28px",
                        textAlign: "right",
                      }}
                    >
                      {tutarText}
                    </td>
                  </tr>
                  <TableRowSplitDivider
                    rowIndex={rowNum}
                    colSpan={7}
                    currentSplitIndex={firstPageLimit}
                  />
                </React.Fragment>
              );
            })
          )
          : (
            <tr>
              <td
                colSpan={7}
                style={{
                  border: "1px solid #000",
                  padding: "8px",
                  textAlign: "center",
                  fontStyle: "italic",
                }}
              >
                Kalem bulunamadı
              </td>
            </tr>
          )}

        {showTotals && (
          <tr>
            <td
              colSpan={6}
              style={{
                border: "1px solid #000",
                padding: "6px 8px",
                textAlign: "right",
                fontWeight: "bold",
              }}
            >
              Toplam Tutar(K.D.V. Hariç)
            </td>
            <td
              style={{
                border: "1px solid #000",
                padding: "6px",
                height: "28px",
                textAlign: "right",
                fontWeight: "bold",
              }}
            >
              {formatMoney(data.toplamTutar)}
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );

  const renderFooterAndSignature = () => {
    const defaultTaahhut =
      "Yukarıda belirtilen ve idarenizce satın alınacak olan malların / hizmetlerin cinsi, özellikleri, miktarı ve diğer şartlarını okudum. KDV hariç yukarıda yazılı toplam bedelle vermeyi kabul ve taahhüt ediyorum.";

    return (
      <div style={{ pageBreakInside: "avoid" }}>
        <p
          style={{
            marginTop: "12px",
            marginBottom: "10px",
            textAlign: "justify",
            fontSize: "10pt",
            lineHeight: 1.45,
          }}
        >
          <EditableField
            name="taahhutMetni"
            multiline
            value={data.taahhutMetni || defaultTaahhut}
            placeholder={defaultTaahhut}
          />
        </p>

        <div
          style={{
            border: "1px solid #000",
            padding: "8px 10px",
            minHeight: "64px",
            marginTop: "8px",
            marginBottom: "14px",
            fontSize: "9.5pt",
            whiteSpace: "pre-wrap",
          }}
        >
          <EditableField
            name="aciklama"
            multiline
            value={data.aciklama || ""}
            placeholder="Açıklama / Not (İsteğe bağlı)"
          />
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            marginTop: "16px",
          }}
        >
          <div
            style={{ fontStyle: "italic", fontSize: "9.5pt", color: "#333" }}
          >
            Para Birimi: Türk Lirası (TL)
          </div>
          <div
            style={{
              width: "240px",
              textAlign: "center",
              fontSize: "10.5pt",
              lineHeight: 1.5,
            }}
          >
            <div>Firma veya Kişinin</div>
            <div>Ad Soyad/İmza/Kaşe</div>
            {(data.teklifSahibi || data.selectedFirma?.unvan) && (
              <div
                style={{
                  marginTop: "6px",
                  fontWeight: "bold",
                  fontSize: "9.5pt",
                }}
              >
                <EditableField
                  name="teklifSahibi"
                  value={data.teklifSahibi || data.selectedFirma?.unvan || ""}
                  placeholder="Firma Unvanı / Adı Soyadı"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  if (!isMultiPage) {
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
            lineHeight: 1.35,
          }}
        >
          {renderHeaderAndMeta()}
          {renderTable(items, 0, true)}
          {renderFooterAndSignature()}
        </div>
      </DocumentLayout>
    );
  }

  return (
    <>
      <DocumentLayout
        data={data as any}
        hideFooter={false}
        pageSize={pageSize}
        orientation={orientation}
        pageNumber={1}
        totalPages={2}
      >
        <div
          style={{
            width: "100%",
            fontSize: "10pt",
            color: "#000",
            fontFamily: "'Times New Roman', Times, serif",
            lineHeight: 1.35,
          }}
        >
          {renderHeaderAndMeta()}
          {renderTable(page1Items, 0, false)}
        </div>
      </DocumentLayout>

      <DocumentLayout
        data={data as any}
        hideFooter={false}
        hideHeader={true}
        pageSize={pageSize}
        orientation={orientation}
        pageNumber={2}
        totalPages={2}
      >
        <div
          style={{
            width: "100%",
            fontSize: "10pt",
            color: "#000",
            fontFamily: "'Times New Roman', Times, serif",
            lineHeight: 1.35,
          }}
        >
          <div
            style={{
              textAlign: "center",
              fontWeight: "bold",
              fontSize: "11pt",
              margin: "4px 0 10px 0",
              textTransform: "uppercase",
            }}
          >
            BİRİM FİYAT TEKLİF CETVELİ
          </div>
          {renderTable(page2Items, firstPageLimit ?? 0, true)}
          {renderFooterAndSignature()}
        </div>
      </DocumentLayout>
    </>
  );
}
