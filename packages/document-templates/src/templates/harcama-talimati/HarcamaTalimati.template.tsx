import React from "react";
import { DocumentLayout } from "../../document/DocumentLayout";
import { EditableField } from "../../document/EditableField";
import { useTemplateEdit } from "../../document/TemplateEditContext";
import {
  DateEditableField,
  PersonelCard,
  PersonelInlineSelect,
} from "../../document/ApprovalSignature";
import { HarcamaTalimatiType } from "./HarcamaTalimati.schema";
import { formatCurrency, getDativeSuffix } from "../../utils/textHelpers";
import {
  HARCAMA_BUDGET_PRESETS,
  useHarcamaTalimati,
} from "./HarcamaTalimati.hook";

export { HARCAMA_BUDGET_PRESETS };

function HarcamaTalimatiButceHelper({
  currentValue,
}: {
  currentValue?: any;
}) {
  const { isEditing, onFieldChange } = useTemplateEdit();
  if (!isEditing || !onFieldChange) return null;

  const handleSelect = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (!val) return;
    const existing = currentValue
      ? Array.isArray(currentValue)
        ? currentValue.join("\n")
        : String(currentValue)
      : "";
    const updated = existing ? `${existing}\n${val}` : val;
    onFieldChange("butceTertibi", updated);
    e.target.value = "";
  };

  return (
    <div
      className="no-print"
      style={{
        marginTop: "6px",
        padding: "4px 8px",
        backgroundColor: "#f8fafc",
        border: "1px dashed #93c5fd",
        borderRadius: "4px",
        fontSize: "8.5pt",
        display: "flex",
        flexDirection: "column",
        gap: "4px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
        <span
          style={{ fontWeight: "bold", color: "#1d4ed8", whiteSpace: "nowrap" }}
        >
          ⚡ Bütçe Tertibi Seç:
        </span>
        <select
          onChange={handleSelect}
          defaultValue=""
          style={{
            fontSize: "8.5pt",
            padding: "2px 6px",
            border: "1px solid #94a3b8",
            borderRadius: "4px",
            backgroundColor: "#fff",
            cursor: "pointer",
            flex: 1,
            color: "#1e293b",
          }}
        >
          <option value="" disabled>
            Hazır analitik bütçe tertiplerinden ekle...
          </option>
          {HARCAMA_BUDGET_PRESETS.map((p) => (
            <option key={p.kod} value={`${p.kod} ${p.ad}`}>
              {p.kod} - {p.ad}
            </option>
          ))}
        </select>
      </div>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "4px",
          marginTop: "2px",
        }}
      >
        {HARCAMA_BUDGET_PRESETS.slice(0, 4).map((p) => (
          <button
            key={p.kod}
            type="button"
            onClick={() => {
              const existing = currentValue
                ? Array.isArray(currentValue)
                  ? currentValue.join("\n")
                  : String(currentValue)
                : "";
              const item = `${p.kod} ${p.ad}`;
              const updated = existing ? `${existing}\n${item}` : item;
              onFieldChange("butceTertibi", updated);
            }}
            style={{
              padding: "1px 6px",
              backgroundColor: "#eff6ff",
              border: "1px solid #bfdbfe",
              borderRadius: "3px",
              fontSize: "7.5pt",
              color: "#1e40af",
              cursor: "pointer",
            }}
            title={`${p.kod} ${p.ad} tertibini doğrudan ekle`}
          >
            + {p.kod}
          </button>
        ))}
      </div>
    </div>
  );
}

interface HarcamaTalimatiProps {
  data?: Partial<HarcamaTalimatiType> & Record<string, any>;
  pageSize?: "A4" | "A3";
  orientation?: "portrait" | "landscape";
  hideHeader?: boolean;
  hideFooter?: boolean;
}

export function HarcamaTalimati({
  data = {},
  pageSize = "A4",
  orientation = "portrait",
  hideHeader,
  hideFooter,
}: HarcamaTalimatiProps) {
  const {
    muhasebeYetkilisiAdi,
    muhasebeYetkilisiSuffix,
    formattedYaklasikMaliyet,
    formattedIsTutari,
    shouldHideHeader,
    shouldHideFooter,
    idareAdi,
    evrakNo,
    formattedTeminSekli,
  } = useHarcamaTalimati({
    data,
    pageSize,
    orientation,
    hideHeader,
    hideFooter,
  });

  const renderArrayOrString = (val: any, fallback = "-") => {
    if (!val) return fallback;
    if (Array.isArray(val)) {
      if (val.length === 0) return fallback;
      return val.map((item, idx) => <div key={idx}>{String(item)}</div>);
    }
    return String(val);
  };

  return (
    <DocumentLayout
      data={data as any}
      hideHeader={shouldHideHeader}
      hideFooter={shouldHideFooter}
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
        }}
      >
        <table
          style={{
            width: "100%",
            tableLayout: "fixed",
            borderCollapse: "collapse",
            border: "1px solid #000",
            marginBottom: "6px",
          }}
        >
          <tbody>
            {/* Title */}
            <tr>
              <th
                colSpan={2}
                style={{
                  border: "1px solid #000",
                  textAlign: "center",
                  fontWeight: "bold",
                  fontSize: "11.5pt",
                  textTransform: "uppercase",
                  padding: "6px",
                  backgroundColor: "#fff",
                }}
              >
                HARCAMA TALİMATI
              </th>
            </tr>

            {/* Sayı and Tarih */}
            <tr>
              <td
                style={{
                  border: "1px solid #000",
                  width: "50%",
                  fontWeight: "bold",
                  padding: "4px 7px",
                }}
              >
                Sayı:{" "}
                <EditableField
                  name="evrakSayisi"
                  value={evrakNo}
                  placeholder="E-00000000-934.01-0001"
                />
              </td>
              <td
                style={{
                  border: "1px solid #000",
                  width: "50%",
                  fontWeight: "bold",
                  textAlign: "right",
                  padding: "4px 7px",
                }}
              >
                Tarih:{" "}
                <DateEditableField
                  name="tarih"
                  value={data.dosyaTarihi || data.tarih}
                  placeholder="GG.AA.YYYY"
                />
              </td>
            </tr>

            {/* Harcama Talebinde Bulunan Birim */}
            <tr>
              <td
                colSpan={2}
                style={{
                  border: "1px solid #000",
                  fontWeight: "bold",
                  padding: "4px 7px 2px 7px",
                }}
              >
                Harcama Talebinde Bulunan Birim:
              </td>
            </tr>
            <tr>
              <td
                colSpan={2}
                style={{
                  border: "1px solid #000",
                  textAlign: "center",
                  fontWeight: "bold",
                  fontSize: "10.5pt",
                  padding: "5px 7px",
                  textTransform: "uppercase",
                }}
              >
                {data.idareAdi ||
                  (data.antetSatirlari && data.antetSatirlari[1]) ||
                  "KURUM / BİRİM ADI"}
              </td>
            </tr>

            {/* YAPILACAK HARCAMANIN */}
            <tr>
              <td
                colSpan={2}
                style={{
                  border: "1px solid #000",
                  textAlign: "center",
                  fontWeight: "bold",
                  backgroundColor: "#fff",
                  fontSize: "10pt",
                  textTransform: "uppercase",
                  padding: "5px",
                }}
              >
                YAPILACAK HARCAMANIN
              </td>
            </tr>

            {/* Gerekçe ve hukuki dayanak */}
            <tr>
              <td
                style={{
                  border: "1px solid #000",
                  width: "35%",
                  fontWeight: "bold",
                  textTransform: "uppercase",
                  padding: "4px 7px",
                }}
              >
                Gerekçesi ve Hukuki Dayanağı
              </td>
              <td
                style={{
                  border: "1px solid #000",
                  width: "65%",
                  padding: "4px 7px",
                }}
              >
                <EditableField
                  name="gerekce"
                  value={data.gerekce}
                  multiline
                  placeholder="Gerekçe"
                />
              </td>
            </tr>

            {/* Konusu / Nev'i / Niteliği */}
            <tr>
              <td
                style={{
                  border: "1px solid #000",
                  width: "35%",
                  fontWeight: "bold",
                  textTransform: "uppercase",
                  padding: "4px 7px",
                }}
              >
                Konusu / Nev'i / Niteliği
              </td>
              <td
                style={{
                  border: "1px solid #000",
                  width: "65%",
                  fontWeight: "bold",
                  padding: "4px 7px",
                }}
              >
                <EditableField
                  name="isAdi"
                  value={data.isAdi || data.konu}
                  placeholder="İşin Adı"
                  style={{ width: "100%" }}
                />
              </td>
            </tr>

            {/* Miktarı */}
            <tr>
              <td
                style={{
                  border: "1px solid #000",
                  width: "35%",
                  fontWeight: "bold",
                  textTransform: "uppercase",
                  padding: "4px 7px",
                }}
              >
                Miktarı
              </td>
              <td
                style={{
                  border: "1px solid #000",
                  width: "65%",
                  padding: "4px 7px",
                }}
              >
                <EditableField
                  name="miktar"
                  value={data.miktar}
                  placeholder="Miktar"
                />
              </td>
            </tr>

            {/* Gerçekleştirme Süresi */}
            <tr>
              <td
                style={{
                  border: "1px solid #000",
                  width: "35%",
                  fontWeight: "bold",
                  textTransform: "uppercase",
                  padding: "4px 7px",
                }}
              >
                Gerçekleştirme Süresi
              </td>
              <td
                style={{
                  border: "1px solid #000",
                  width: "65%",
                  padding: "4px 7px",
                }}
              >
                <EditableField
                  name="sure"
                  value={data.sure}
                  placeholder="Gerçekleştirme Süresi"
                />
              </td>
            </tr>

            {/* Gerçekleştirme Usulü */}
            <tr>
              <td
                style={{
                  border: "1px solid #000",
                  width: "35%",
                  fontWeight: "bold",
                  textTransform: "uppercase",
                  padding: "4px 7px",
                }}
              >
                Gerçekleştirme Usulü
              </td>
              <td
                style={{
                  border: "1px solid #000",
                  width: "65%",
                  padding: "4px 7px",
                }}
              >
                <EditableField
                  name="teminSekli"
                  value={formattedTeminSekli}
                  placeholder="Gerçekleştirme Usulü"
                />
              </td>
            </tr>

            {/* Tutarı veya yaklaşık bedeli */}
            <tr>
              <td
                style={{
                  border: "1px solid #000",
                  width: "35%",
                  fontWeight: "bold",
                  textTransform: "uppercase",
                  padding: "4px 7px",
                }}
              >
                Tutarı veya Yaklaşık Bedeli
              </td>
              <td
                style={{
                  border: "1px solid #000",
                  width: "65%",
                  padding: "4px 7px",
                }}
              >
                {formattedYaklasikMaliyet}
              </td>
            </tr>

            {/* Kullanılabilir ödenek tutarı */}
            <tr>
              <td
                style={{
                  border: "1px solid #000",
                  width: "35%",
                  fontWeight: "bold",
                  textTransform: "uppercase",
                  padding: "4px 7px",
                }}
              >
                Kullanılabilir Ödenek Tutarı
              </td>
              <td
                style={{
                  border: "1px solid #000",
                  width: "65%",
                  padding: "4px 7px",
                }}
              >
                <EditableField
                  name="odenekTutari"
                  value={data.odenekTutari
                    ? formatCurrency(data.odenekTutari, "", true)
                    : ""}
                  placeholder="Kullanılabilir Ödenek Tutarı"
                />
              </td>
            </tr>

            {/* Ödeneğin bütçe tertibi */}
            <tr>
              <td
                style={{
                  border: "1px solid #000",
                  width: "35%",
                  fontWeight: "bold",
                  textTransform: "uppercase",
                  padding: "4px 7px",
                }}
              >
                Ödeneğin Bütçe Tertibi
              </td>
              <td
                style={{
                  border: "1px solid #000",
                  width: "65%",
                  padding: "4px 7px",
                  whiteSpace: "pre-wrap",
                }}
              >
                <EditableField
                  name="butceTertibi"
                  value={Array.isArray(data.butceTertibi)
                    ? data.butceTertibi.join("\n")
                    : data.butceTertibi !== undefined &&
                        data.butceTertibi !== null
                    ? String(data.butceTertibi)
                    : ""}
                  multiline
                  placeholder="Ödeneğin Bütçe Tertibi (Satır satır bütçe tertiplerini giriniz...)"
                  style={{ width: "100%", display: "block" }}
                />
                <HarcamaTalimatiButceHelper currentValue={data.butceTertibi} />
              </td>
            </tr>

            {/* Gerçekleştirme görevlileri */}
            <tr>
              <td
                style={{
                  border: "1px solid #000",
                  width: "35%",
                  fontWeight: "bold",
                  textTransform: "uppercase",
                  padding: "4px 7px",
                }}
              >
                Gerçekleştirme Görevlileri
              </td>
              <td
                style={{
                  border: "1px solid #000",
                  width: "65%",
                  padding: "4px 7px",
                }}
              >
                <PersonelInlineSelect
                  nameField="gerceklestirmeGorevlisiAdi"
                  unvanField="gerceklestirmeGorevlisiUnvan"
                  value={data.gerceklestirmeGorevlisiAdi ||
                    (typeof data.gerceklestirmeGorevlileri === "string"
                      ? data.gerceklestirmeGorevlileri
                      : Array.isArray(data.gerceklestirmeGorevlileri) &&
                          data.gerceklestirmeGorevlileri.length > 0
                      ? data.gerceklestirmeGorevlileri.join(", ")
                      : "")}
                  placeholder="Gerçekleştirme Görevlisi Seçiniz..."
                />
                {(data.gerceklestirmeGorevlisiUnvan ||
                    data.gerceklestirmeGorevlisiUnvani)
                  ? (
                    <span style={{ marginLeft: "4px", color: "#475569" }}>
                      (
                      {data.gerceklestirmeGorevlisiUnvan ||
                        data.gerceklestirmeGorevlisiUnvani}
                      )
                    </span>
                  )
                  : null}
              </td>
            </tr>

            {/* AÇIKLAMALAR */}
            <tr>
              <td
                colSpan={2}
                style={{
                  border: "1px solid #000",
                  textAlign: "center",
                  fontWeight: "bold",
                  backgroundColor: "#fff",
                  fontSize: "10pt",
                  textTransform: "uppercase",
                  padding: "4px",
                }}
              >
                AÇIKLAMALAR
              </td>
            </tr>
            <tr>
              <td
                colSpan={2}
                style={{
                  border: "1px solid #000",
                  fontSize: "9.5pt",
                  textAlign: "justify",
                  padding: "5px 7px",
                  whiteSpace: "pre-wrap",
                }}
              >
                <EditableField
                  name="aciklama"
                  value={data.aciklama || data.isinAciklamasi || data.isAdi ||
                    data.isinAdi || data.gerekce}
                  multiline
                  placeholder="Açıklama giriniz..."
                />
              </td>
            </tr>
          </tbody>
        </table>

        {/* ONAY BLOCK */}
        <table
          style={{
            width: "100%",
            tableLayout: "fixed",
            borderCollapse: "collapse",
            border: "1px solid #000",
          }}
        >
          <tbody>
            <tr>
              <td
                colSpan={2}
                style={{
                  border: "1px solid #000",
                  textAlign: "center",
                  fontWeight: "bold",
                  backgroundColor: "#fff",
                  fontSize: "10pt",
                  textTransform: "uppercase",
                  padding: "3px",
                }}
              >
                ONAY
              </td>
            </tr>
            <tr>
              <td
                style={{
                  border: "1px solid #000",
                  borderBottom: "none",
                  width: "50%",
                  verticalAlign: "top",
                  padding: "5px 7px",
                  textAlign: "justify",
                  fontSize: "9pt",
                }}
              >
                Yukarıda belirtilen harcamanın yaptırılması için harcama
                yetkilisi mutemedi{" "}
                <strong title="Komisyonda Muhasebe Yetkilisi kimse o gelir buraya.">
                  {muhasebeYetkilisiAdi || "Muhasebe Yetkilisi"}
                </strong>
                {muhasebeYetkilisiSuffix}, işin tutarı,{" "}
                <strong>
                  <EditableField
                    name="isTutari"
                    value={formattedIsTutari}
                    placeholder="İşin Tutarı"
                  />{" "}
                  TL
                </strong>
                , avans verilmesi hususu olurlarınıza arz olunur.
              </td>
              <td
                style={{
                  border: "1px solid #000",
                  borderBottom: "none",
                  width: "50%",
                  verticalAlign: "middle",
                  textAlign: "center",
                  padding: "5px 7px",
                  fontWeight: "bold",
                  fontSize: "10.5pt",
                }}
              >
                OLUR
              </td>
            </tr>
            <tr>
              <td
                style={{
                  border: "1px solid #000",
                  borderTop: "none",
                  width: "50%",
                  padding: "6px 8px",
                  textAlign: "center",
                  verticalAlign: "top",
                }}
              >
                <div style={{ fontSize: "9.5pt" }}>
                  Teklif Eden Yetkili<br />
                  <DateEditableField
                    name="sunumTarihi"
                    value={data.sunumTarihi || data.dosyaTarihi || data.tarih}
                    placeholder="GG.AA.YYYY"
                  />
                </div>
                <div
                  title="Komisyonda Gerçekleştirme Görevlisi kimse o gelir buraya."
                  style={{
                    display: "flex",
                    width: "100%",
                    justifyContent: "center",
                    marginTop: "4px",
                  }}
                >
                  <div
                    style={{
                      textAlign: "center",
                      minWidth: "180px",
                      maxWidth: "100%",
                      lineHeight: 1.45,
                    }}
                  >
                    <div style={{ fontWeight: "bold", fontSize: "11pt" }}>
                      {data.gerceklestirmeGorevlisiAdi ||
                        data.teklifEdenPersonelAdi ||
                        data.hazirlayanPersonelAdi ||
                        "Gerçekleştirme Görevlisi"}
                    </div>
                    <div style={{ fontSize: "11pt" }}>
                      {(data.gerceklestirmeGorevlisiAdi
                        ? data.gerceklestirmeGorevlisiUnvan ||
                          data.gerceklestirmeGorevlisiUnvani
                        : undefined) ||
                        data.teklifEdenPersonelUnvan ||
                        data.hazirlayanPersonelUnvan ||
                        data.gerceklestirmeGorevlisiUnvan ||
                        data.gerceklestirmeGorevlisiUnvani ||
                        "Gerçekleştirme Görevlisi"}
                    </div>
                  </div>
                </div>
              </td>
              <td
                style={{
                  border: "1px solid #000",
                  borderTop: "none",
                  width: "50%",
                  padding: "6px 8px",
                  textAlign: "center",
                  verticalAlign: "top",
                }}
              >
                <div style={{ fontSize: "9.5pt" }}>
                  Harcama Yetkilisi<br />
                  <DateEditableField
                    name="olurTarihi"
                    value={data.olurTarihi || data.onayTarihi ||
                      data.dosyaTarihi || data.tarih}
                    placeholder="GG.AA.YYYY"
                  />
                </div>
                <div
                  title="Komisyonda Harcama Yetkilisi kimse o gelir buraya."
                  style={{
                    display: "flex",
                    width: "100%",
                    justifyContent: "center",
                    marginTop: "4px",
                  }}
                >
                  <div
                    style={{
                      textAlign: "center",
                      minWidth: "180px",
                      maxWidth: "100%",
                      lineHeight: 1.45,
                    }}
                  >
                    <div style={{ fontWeight: "bold", fontSize: "11pt" }}>
                      {data.harcamaYetkilisiAdi ||
                        data.onaylayanPersonelAdi ||
                        "Harcama Yetkilisi"}
                    </div>
                    <div style={{ fontSize: "11pt" }}>
                      {(data.harcamaYetkilisiAdi
                        ? data.harcamaYetkilisiUnvan
                        : undefined) ||
                        data.onaylayanPersonelUnvan ||
                        data.harcamaYetkilisiUnvan ||
                        "Harcama Yetkilisi"}
                    </div>
                  </div>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </DocumentLayout>
  );
}
