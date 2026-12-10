import React from "react";
import { DocumentLayout } from "../../document/DocumentLayout";
import { EditableField } from "../../document/EditableField";
import { DateEditableField } from "../../document/ApprovalSignature";
import { DogrudanTeminOnayBelgesiType } from "./DogrudanTeminOnayBelgesi.schema";
import { useDogrudanTeminOnayBelgesi } from "./DogrudanTeminOnayBelgesi.hook";

interface DogrudanTeminOnayBelgesiProps {
  data?: Partial<DogrudanTeminOnayBelgesiType> & Record<string, any>;
  pageSize?: "A4" | "A3";
  orientation?: "portrait" | "landscape";
}

export function DogrudanTeminOnayBelgesi({
  data = {},
  pageSize = "A4",
  orientation = "portrait",
}: DogrudanTeminOnayBelgesiProps) {
  const {
    idareAdi,
    vmakamina,
    butceTertibiList,
    eklerList,
    gorevlendirilenPersoneller,
    muayenePersoneller,
    rows,
    onayTarihi,
    hazirlayanAdi,
    hazirlayanUnvan,
    onaylayanAdi,
    onaylayanUnvan,
  } = useDogrudanTeminOnayBelgesi({ data, pageSize, orientation });

  const hideHeader = (data as any)?.antetGoster === false ||
    (data as any)?.hideHeader === true;

  return (
    <DocumentLayout
      data={data as any}
      hideHeader={hideHeader}
      hideFooter={false}
      pageSize={pageSize}
      orientation={orientation}
      pageNumber={1}
      totalPages={1}
    >
      <div
        style={{
          width: "100%",
          fontSize: "10.5pt",
          color: "#000",
          fontFamily: "'Times New Roman', Times, serif",
          lineHeight: 1.4,
        }}
      >
        {/* UNIFIED BORDER-COLLAPSE TABLE (Tüm bölümler tek birleşik çerçevede) */}
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            border: "1px solid #000",
          }}
        >
          <tbody>
            {/* TITLE */}
            <tr>
              <td
                colSpan={2}
                style={{
                  border: "1px solid #000",
                  textAlign: "center",
                  fontWeight: "bold",
                  fontSize: "12pt",
                  padding: "10px 8px",
                  textTransform: "uppercase",
                  letterSpacing: "0.5px",
                }}
              >
                ONAY BELGESİ
              </td>
            </tr>
            <tr>
              <td
                style={{
                  border: "1px solid #000",
                  padding: "5px 8px",
                  fontSize: "9.5pt",
                  width: "38%",
                  fontWeight: "bold",
                }}
              >
                ALIMI YAPAN İDARENİN ADI
              </td>
              <td
                style={{
                  border: "1px solid #000",
                  padding: "5px 8px",
                  fontSize: "9.5pt",
                  width: "62%",
                }}
              >
                <EditableField
                  name="idareAdi"
                  value={idareAdi}
                  placeholder="İdare Adı"
                />
              </td>
            </tr>
            <tr>
              <td
                style={{
                  border: "1px solid #000",
                  padding: "5px 8px",
                  fontSize: "9.5pt",
                  fontWeight: "bold",
                }}
              >
                BELGE TARİH VE SAYISI
              </td>
              <td
                style={{
                  border: "1px solid #000",
                  padding: "5px 8px",
                  fontSize: "9.5pt",
                }}
              >
                <DateEditableField
                  name="dosyaTarihi"
                  value={data.dosyaTarihi || data.tarih}
                  placeholder="GG.AA.YYYY"
                />
                {" \u00A0\u00A0\u00A0\u00A0 - \u00A0\u00A0\u00A0\u00A0 "}
                <EditableField
                  name="evrakSayisi"
                  value={data.evrakSayisi}
                  placeholder="Evrak Sayısı"
                />
              </td>
            </tr>
            {/* CENTERED MAKAM / MUHATAP ROW */}
            <tr>
              <td
                colSpan={2}
                style={{
                  border: "1px solid #000",
                  textAlign: "center",
                  fontWeight: "bold",
                  padding: "10px 8px",
                  textTransform: "uppercase",
                  fontSize: "10pt",
                }}
              >
                <EditableField
                  name="vmakamina"
                  value={vmakamina}
                  placeholder="Makam Adı (Örn: HARCAMA YETKİLİSİ MAKAMINA)"
                />
              </td>
            </tr>

            {/* SECOND SECTION: BILGILER */}
            <tr>
              <td
                colSpan={2}
                style={{
                  border: "1px solid #000",
                  textAlign: "center",
                  fontWeight: "bold",
                  fontSize: "10pt",
                  padding: "10px 8px",
                  textTransform: "uppercase",
                }}
              >
                DOĞRUDAN TEMİN İLE İLGİLİ BİLGİLER
              </td>
            </tr>
            {rows.map((row) => (
              <tr key={row.id}>
                <td
                  style={{
                    border: "1px solid #000",
                    padding: "5px 8px",
                    fontSize: "9.5pt",
                    width: "38%",
                    fontWeight: "bold",
                  }}
                >
                  {row.label}
                </td>
                <td
                  style={{
                    border: "1px solid #000",
                    padding: "5px 8px",
                    fontSize: "9.5pt",
                    fontWeight: row.isBold ? "bold" : "normal",
                  }}
                >
                  {row.id === "butceTertibi"
                    ? (
                      butceTertibiList.length > 0
                        ? (
                          <div>
                            {butceTertibiList.map((
                              item: string,
                              idx: number,
                            ) => (
                              <div key={idx}>
                                <EditableField
                                  name={`butceTertibi_${idx}`}
                                  value={item}
                                  placeholder="Bütçe Tertibi"
                                />
                              </div>
                            ))}
                          </div>
                        )
                        : (
                          <EditableField
                            name="butceTertibi_0"
                            value="Belirtilmedi"
                            placeholder="Bütçe Tertibi"
                          />
                        )
                    )
                    : row.renderValue
                    ? (
                      row.renderValue()
                    )
                    : (
                      <EditableField
                        name={row.name}
                        value={row.value}
                        placeholder={row.placeholder}
                        selectOptions={row.selectOptions}
                      />
                    )}
                </td>
              </tr>
            ))}
            {/* THIRD SECTION: DIĞER AÇIKLAMALAR */}
            <tr>
              <td
                colSpan={2}
                style={{
                  border: "1px solid #000",
                  textAlign: "center",
                  fontWeight: "bold",
                  fontSize: "10pt",
                  padding: "10px 8px",
                  textTransform: "uppercase",
                }}
              >
                DOĞRUDAN TEMİN İLE İLGİLİ DİĞER AÇIKLAMALAR
              </td>
            </tr>
            <tr>
              <td
                colSpan={2}
                style={{
                  border: "1px solid #000",
                  padding: 0,
                  verticalAlign: "top",
                }}
              >
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    tableLayout: "fixed",
                  }}
                >
                  <tbody>
                    <tr>
                      <td
                        style={{
                          width: "50%",
                          borderRight: "1px solid #000",
                          height: "140px",
                          verticalAlign: "top",
                          padding: "6px 8px",
                          fontSize: "9pt",
                          textAlign: "left",
                          lineHeight: 1.35,
                        }}
                      >
                        <div
                          style={{
                            fontWeight: "bold",
                            marginBottom: "4px",
                            textDecoration: "underline",
                          }}
                        >
                          Görevlendirilen Personel &amp; Komisyonlar
                        </div>

                        <p style={{ margin: "0 0 4px 0", textAlign: "justify" }}>
                          Bu işin piyasa fiyat araştırmasında aşağıda isim ve
                          unvanları yazılı personel(ler) görevlendirilmiştir:
                        </p>
                        {gorevlendirilenPersoneller.length > 0 ? (
                          <ul
                            style={{
                              margin: "0 0 8px 0",
                              paddingLeft: "16px",
                              listStyleType: "disc",
                            }}
                          >
                            {gorevlendirilenPersoneller.map((p, idx) => (
                              <li key={`piyasa-${p.adSoyad}-${idx}`} style={{ marginBottom: "2px" }}>
                                <strong>{p.adSoyad}</strong>
                                {p.unvan ? ` - ${p.unvan}` : ""}
                                {p.gorev ? ` (${p.gorev})` : ""}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <div style={{ marginBottom: "8px" }}>
                            <EditableField
                              name="gorevlendirmeMetni"
                              value={(data as any).gorevlendirmeMetni || ""}
                              placeholder="Piyasa fiyat araştırması görevlisi atanmamış..."
                              multiline
                            />
                          </div>
                        )}

                        <p style={{ margin: "0 0 4px 0", textAlign: "justify" }}>
                          Bu işin Muayene ve Kabul Komisyonu aşağıda isimleri
                          yazılı personelden oluşturulmuştur:
                        </p>
                        {muayenePersoneller.length > 0 ? (
                          <ul
                            style={{
                              margin: 0,
                              paddingLeft: "16px",
                              listStyleType: "disc",
                            }}
                          >
                            {muayenePersoneller.map((p, idx) => (
                              <li key={`muayene-${p.adSoyad}-${idx}`} style={{ marginBottom: "2px" }}>
                                <strong>{p.adSoyad}</strong>
                                {p.unvan ? ` - ${p.unvan}` : ""}
                                {p.gorev ? ` (${p.gorev})` : ""}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <EditableField
                            name="muayeneKomisyonMetni"
                            value={(data as any).muayeneKomisyonMetni || ""}
                            placeholder="Muayene ve Kabul Komisyonu atanmamış..."
                            multiline
                          />
                        )}
                      </td>
                      <td
                        style={{
                          width: "50%",
                          height: "140px",
                          verticalAlign: "top",
                          padding: "6px 8px",
                          fontSize: "9.5pt",
                          textAlign: "justify",
                          lineHeight: 1.35,
                        }}
                      >
                        <div
                          style={{
                            fontWeight: "bold",
                            fontSize: "9pt",
                            marginBottom: "4px",
                            textDecoration: "underline",
                          }}
                        >
                          İşin Niteliği ve Özel Şartlar
                        </div>
                        <EditableField
                          name="isinAciklamasi"
                          value={
                            data.isinAciklamasi ||
                            (data as any).notlar ||
                            "Yukarıda belirtilen ihtiyacın 4734 sayılı Kamu İhale Kanununun 22/d maddesi uyarınca doğrudan temin usulüyle karşılanması ve piyasa fiyat araştırması yapılarak alımın gerçekleştirilmesi hususunda onaylarınızı arz ederim."
                          }
                          placeholder="İşin kapsamı, teslim süresi veya özel notları giriniz..."
                          multiline
                        />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>

            {/* FOURTH SECTION: ONAY */}
            <tr>
              <td
                colSpan={2}
                style={{
                  border: "1px solid #000",
                  textAlign: "center",
                  fontWeight: "bold",
                  fontSize: "10pt",
                  padding: "10px 8px",
                  textTransform: "uppercase",
                }}
              >
                ONAY
              </td>
            </tr>
            <tr>
              <td
                colSpan={2}
                style={{
                  border: "1px solid #000",
                  padding: 0,
                }}
              >
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    pageBreakInside: "avoid",
                  }}
                >
                  <tbody>
                    <tr>
                      {/* LEFT COLUMN (Arz Eden) */}
                      <td
                        style={{
                          borderRight: "1px solid #000",
                          padding: "16px 10px 18px 10px",
                          width: "50%",
                          verticalAlign: "top",
                          textAlign: "center",
                          fontSize: "9.5pt",
                        }}
                      >
                <div
                  style={{
                    textAlign: "center",
                    marginBottom: "18px",
                    lineHeight: 1.35,
                  }}
                >
                  Yukarıda belirtilen işin doğrudan temin yoluyla satın alınması
                  hususunda onaylarınızı arz ederim.
                </div>
                <div style={{ marginTop: "22px", textAlign: "center" }}>
                  <div>
                    <DateEditableField
                      name="tarih"
                      value={data.dosyaTarihi || data.tarih}
                      placeholder="GG.AA.YYYY"
                    />
                  </div>
                  <div style={{ marginTop: "42px", fontWeight: "bold" }}>
                    <EditableField
                      name="hazirlayanPersonelAdi"
                      value={hazirlayanAdi}
                      placeholder="Ad Soyad"
                    />
                  </div>
                  <div>
                    <EditableField
                      name="hazirlayanPersonelUnvan"
                      value={hazirlayanUnvan}
                      placeholder="Ünvan"
                    />
                  </div>
                  <div>Gerçekleştirme Görevlisi</div>
                </div>
              </td>

                      {/* RIGHT COLUMN (Onaylayan) */}
                      <td
                        style={{
                          padding: "16px 10px 18px 10px",
                          width: "50%",
                          verticalAlign: "top",
                          textAlign: "center",
                          fontSize: "9.5pt",
                        }}
                      >
                <div
                  style={{
                    fontWeight: "bold",
                    marginBottom: "18px",
                    textAlign: "center",
                  }}
                >
                  UYGUNDUR
                </div>
                <div style={{ marginTop: "36px", textAlign: "center" }}>
                  <div>
                    <DateEditableField
                      name="onayTarihi"
                      value={onayTarihi}
                      placeholder="GG.AA.YYYY"
                    />
                  </div>
                  <div style={{ marginTop: "42px", fontWeight: "bold" }}>
                    <EditableField
                      name="onaylayanPersonelAdi"
                      value={onaylayanAdi}
                      placeholder="Ad Soyad"
                    />
                  </div>
                  <div>
                    <EditableField
                      name="onaylayanPersonelUnvan"
                      value={onaylayanUnvan}
                      placeholder="Ünvan"
                    />
                  </div>
                  <div>Harcama Yetkilisi</div>
                </div>
              </td>
            </tr>
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>

        {/* EKLER */}
        {eklerList.length > 0 && (
          <div
            className="paged-keep-together"
            style={{
              marginTop: "12px",
              fontSize: "9.5pt",
              textAlign: "left",
              pageBreakInside: "avoid",
            }}
          >
            <strong>EKLER:</strong>
            <ol
              style={{ margin: "4px 0 0 16px", padding: 0, lineHeight: 1.35 }}
            >
              {eklerList.map((ek: string, idx: number) => (
                <li key={idx}>{ek}</li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </DocumentLayout>
  );
}
