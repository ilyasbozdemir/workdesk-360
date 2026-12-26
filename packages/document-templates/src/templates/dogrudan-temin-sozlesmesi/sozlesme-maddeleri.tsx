import React from "react";
import { EditableField } from "../../document/EditableField";
import { DateEditableField } from "../../document/ApprovalSignature";
import type { DogrudanTeminSozlesmesiType } from "./DogrudanTeminSozlesmesi.schema";

export type SozlesmeVaryanti = "normal" | "uzun" | "alternatif";

export type SozlesmeMaddeKey =
  | "taraflar"
  | "bilgiler"
  | "dil"
  | "tanimlar"
  | "isinNiteligi"
  | "bedelVeSure"
  | "ekler"
  | "odemeVeAvans"
  | "vergiHarc"
  | "teslimAlma"
  | "montajDestek"
  | "teminat"
  | "odemeSartlari"
  | "avans"
  | "fiyatFarki"
  | "altYuklenici"
  | "uymayanIsler"
  | "gecikmeCezasi"
  | "sureUzatimi"
  | "yukleniciYukumlulukleri"
  | "yukleniciFesih"
  | "sozlesmeDegisikligi"
  | "denetimMuayene"
  | "digerHususlar"
  | "anlasmazliklar"
  | "yururluk";

export interface SozlesmeMaddeProps {
  maddeNo: number;
  toplamMadde: number;
  sureUzatimiMaddeNo?: number;
  varyant: SozlesmeVaryanti;
  data: Partial<DogrudanTeminSozlesmesiType> & Record<string, any>;
}

const pStyle: React.CSSProperties = {
  textAlign: "justify",
  marginTop: 0,
  marginBottom: "8px",
};

const labelCellStyle: React.CSSProperties = {
  fontWeight: "bold",
  width: "210px",
  padding: "2px 4px",
  verticalAlign: "top",
};

const valCellStyle: React.CSSProperties = {
  padding: "2px 4px",
  verticalAlign: "top",
};

const normalLabelCellStyle: React.CSSProperties = {
  width: "210px",
  padding: "2px 4px",
  verticalAlign: "top",
};

const getKurum = (data: Record<string, any>) =>
  data.kurumAdi ||
  data.idareAdi ||
  (Array.isArray(data.antetSatirlari) && data.antetSatirlari[1]) ||
  "İDARE";

const getYuklenici = (data: Record<string, any>) =>
  data.yukleniciFirma || data.firmaUnvan || "YÜKLENİCİ FİRMA";

const getIsinAdi = (data: Record<string, any>) =>
  data.isinAdi || data.dosyaKonusu || "";

const formatCurrency = (val: unknown): string => {
  if (val === null || val === undefined || val === "") return "";
  if (typeof val === "number" && Number.isFinite(val)) {
    return val.toLocaleString("tr-TR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  return String(val);
};

/* ------------------------------------------------------------------ */
/*  Madde Bileşenleri                                                 */
/* ------------------------------------------------------------------ */

export function TaraflarMaddesi({ maddeNo, data }: SozlesmeMaddeProps) {
  const kurum = getKurum(data);
  const yuklenici = getYuklenici(data);

  return (
    <p style={pStyle}>
      <b>Madde {maddeNo} - Sözleşmenin Tarafları:</b>
      <br />
      Bu sözleşme bir tarafta <b>{kurum}</b> (Bundan böyle İdare diye
      anılacaktır) ile diğer tarafta{" "}
      <b>
        <EditableField
          name="yukleniciFirma"
          value={yuklenici}
          placeholder="Yüklenici Firma"
        />
      </b>{" "}
      (Bundan böyle Yüklenici olarak anılacaktır) arasında aşağıda yazılı şartlar
      dahilinde akdedilmiştir.
    </p>
  );
}

export function BilgilerMaddesi({ maddeNo, varyant, data }: SozlesmeMaddeProps) {
  const showVergi =
    varyant === "alternatif" ||
    Boolean(
      data.idareVergiDairesi ||
        data.idareVergiNo ||
        data.yukleniciVergiDairesi ||
        data.yukleniciVergiNo
    );

  const idareVergi = [data.idareVergiDairesi, data.idareVergiNo]
    .filter(Boolean)
    .join(" ");
  const yukleniciVergi = [data.yukleniciVergiDairesi, data.yukleniciVergiNo]
    .filter(Boolean)
    .join(" ");

  return (
    <div style={{ textAlign: "justify", marginBottom: "8px" }}>
      <b>Madde {maddeNo} - Taraflara Ait Bilgiler</b>
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          margin: "4px 0 6px 0",
          fontSize: "9.5pt",
        }}
      >
        <tbody>
          <tr>
            <td style={labelCellStyle}>
              <b>{maddeNo}.1</b> İdarenin Adresi
            </td>
            <td style={valCellStyle}>
              :{" "}
              <EditableField
                name="idareAdresi"
                value={data.idareAdresi || getKurum(data)}
                placeholder="İdare Adresi"
              />
            </td>
          </tr>
          <tr>
            <td style={normalLabelCellStyle}>Telefon / Faks</td>
            <td style={valCellStyle}>
              : {data.idareTelefon || "-"}
              {data.idareFaks ? ` / ${data.idareFaks}` : ""}
            </td>
          </tr>
          <tr>
            <td style={normalLabelCellStyle}>E-Posta Adresi</td>
            <td style={valCellStyle}>: {data.idareEposta || "-"}</td>
          </tr>
          {showVergi && (
            <tr>
              <td style={normalLabelCellStyle}>Vergi Dairesi ve Numarası</td>
              <td style={valCellStyle}>
                :{" "}
                <EditableField
                  name="idareVergiBilgisi"
                  value={idareVergi}
                  placeholder="Vergi Dairesi / No"
                />
              </td>
            </tr>
          )}
          <tr>
            <td style={labelCellStyle}>
              <b>{maddeNo}.2</b> Yüklenicinin Tebligat Adresi
            </td>
            <td style={valCellStyle}>
              :{" "}
              <EditableField
                name="yukleniciAdresi"
                value={data.yukleniciAdresi}
                placeholder="Yüklenici Adresi"
              />
              {data.yukleniciIlce ? ` ${data.yukleniciIlce}` : ""}
              {data.yukleniciIl ? ` - ${data.yukleniciIl}` : ""}
            </td>
          </tr>
          <tr>
            <td style={normalLabelCellStyle}>Telefon / Faks</td>
            <td style={valCellStyle}>
              : {data.yukleniciTelefon || "-"}
              {data.yukleniciFaks ? ` - ${data.yukleniciFaks}` : ""}
            </td>
          </tr>
          <tr>
            <td style={normalLabelCellStyle}>E-Posta Adresi</td>
            <td style={valCellStyle}>: {data.yukleniciEposta || "-"}</td>
          </tr>
          {showVergi && (
            <tr>
              <td style={normalLabelCellStyle}>Vergi Dairesi ve Numarası</td>
              <td style={valCellStyle}>
                :{" "}
                <EditableField
                  name="yukleniciVergiBilgisi"
                  value={yukleniciVergi}
                  placeholder="Vergi Dairesi / No"
                />
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <p style={{ ...pStyle, marginBottom: 0 }}>
        <b>{maddeNo}.3</b> Her iki taraf madde {maddeNo}.1 ve {maddeNo}.2&apos;de
        belirtilen adreslerini tebligat adresi olarak kabul etmişlerdir. Adres
        değişiklikleri usulüne uygun şekilde karşı tarafa tebliğ edilmedikçe en
        son bildirilen adrese yapılacak tebliğ ilgili tarafa yapılmış sayılır.
      </p>
    </div>
  );
}

export function SozlesmeDiliMaddesi({ maddeNo }: SozlesmeMaddeProps) {
  return (
    <p style={pStyle}>
      <b>Madde {maddeNo} - Sözleşmenin Dili:</b>
      <br />
      Sözleşme Türkçe olarak hazırlanmıştır.
    </p>
  );
}

export function TanimlarMaddesi({ maddeNo }: SozlesmeMaddeProps) {
  return (
    <p style={pStyle}>
      <b>Madde {maddeNo} - Tanımlar:</b>
      <br />
      Bu sözleşmenin uygulanmasında, 4734 sayılı Kamu İhale Kanunu ve 4735
      sayılı Kamu İhale Sözleşmeleri Kanunu ve ihale dokümanını oluşturan
      belgelerde yer alan tanımlar geçerlidir.
    </p>
  );
}

export function IsinNiteligiMaddesi({
  maddeNo,
  varyant,
  data,
}: SozlesmeMaddeProps) {
  const items = Array.isArray(data.ihtiyacKalemleri)
    ? data.ihtiyacKalemleri
    : [];
  const kalemSayisi = data.kalemSayisi || items.length || 1;
  const showPrices = varyant === "alternatif";
  const showAciklama = varyant !== "normal";
  const toplamText = formatCurrency(data.genelToplam);

  return (
    <div style={{ marginBottom: "8px" }}>
      <p style={{ ...pStyle, marginBottom: "4px" }}>
        <b>
          Madde {maddeNo} - İşin Niteliği, Türü, Miktarı ve İşin Yapılma / Malın
          Teslim Edilme Yeri Tarihi
        </b>
        <br />
        <b>{maddeNo}.1</b> İşin Niteliği, Türü, Miktarı : {kalemSayisi} kalem{" "}
        <EditableField
          name="isinAdi"
          value={getIsinAdi(data)}
          placeholder="İşin Adı"
        />
      </p>

      {showAciklama && (
        <div style={{ marginBottom: "6px" }}>
          <EditableField
            name="nitelikAciklama"
            value={data.nitelikAciklama}
            placeholder="İşin niteliği / açıklaması..."
            multiline
          />
        </div>
      )}

      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          margin: "6px 0 8px 0",
          fontSize: "9pt",
        }}
      >
        <thead>
          <tr style={{ backgroundColor: "#f7f7f7" }}>
            <th
              style={{
                border: "1px solid #888",
                padding: "4px 6px",
                width: "7%",
                textAlign: "center",
              }}
            >
              Sıra
            </th>
            <th
              style={{
                border: "1px solid #888",
                padding: "4px 6px",
                textAlign: "left",
              }}
            >
              Malzeme/Hizmet Adı
            </th>
            <th
              style={{
                border: "1px solid #888",
                padding: "4px 6px",
                textAlign: "left",
              }}
            >
              Özelliği
            </th>
            <th
              style={{
                border: "1px solid #888",
                padding: "4px 6px",
                width: "11%",
                textAlign: "center",
              }}
            >
              Birimi
            </th>
            {showPrices && (
              <th
                style={{
                  border: "1px solid #888",
                  padding: "4px 6px",
                  width: "13%",
                  textAlign: "right",
                }}
              >
                Birim Fiyat
              </th>
            )}
            <th
              style={{
                border: "1px solid #888",
                padding: "4px 6px",
                width: "10%",
                textAlign: "right",
              }}
            >
              Miktarı
            </th>
            {showPrices && (
              <th
                style={{
                  border: "1px solid #888",
                  padding: "4px 6px",
                  width: "13%",
                  textAlign: "right",
                }}
              >
                Tutar
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {items.length > 0 ? (
            items.map((item: any, idx: number) => (
              <tr key={idx}>
                <td
                  style={{
                    border: "1px solid #888",
                    padding: "3px 6px",
                    textAlign: "center",
                    verticalAlign: "top",
                  }}
                >
                  {item.siraNo ?? idx + 1}
                </td>
                <td
                  style={{
                    border: "1px solid #888",
                    padding: "3px 6px",
                    verticalAlign: "top",
                  }}
                >
                  {item.malzemeAdi || item.aciklama || "-"}
                </td>
                <td
                  style={{
                    border: "1px solid #888",
                    padding: "3px 6px",
                    verticalAlign: "top",
                  }}
                >
                  {item.ozelligi || ""}
                </td>
                <td
                  style={{
                    border: "1px solid #888",
                    padding: "3px 6px",
                    textAlign: "center",
                    verticalAlign: "top",
                  }}
                >
                  {item.birimi || "Adet"}
                </td>
                {showPrices && (
                  <td
                    style={{
                      border: "1px solid #888",
                      padding: "3px 6px",
                      textAlign: "right",
                      verticalAlign: "top",
                    }}
                  >
                    {formatCurrency(item.birimFiyat)}
                  </td>
                )}
                <td
                  style={{
                    border: "1px solid #888",
                    padding: "3px 6px",
                    textAlign: "right",
                    verticalAlign: "top",
                  }}
                >
                  {item.miktar ?? 1}
                </td>
                {showPrices && (
                  <td
                    style={{
                      border: "1px solid #888",
                      padding: "3px 6px",
                      textAlign: "right",
                      verticalAlign: "top",
                    }}
                  >
                    {formatCurrency(item.tutar)}
                  </td>
                )}
              </tr>
            ))
          ) : (
            <tr>
              <td
                colSpan={showPrices ? 7 : 5}
                style={{
                  border: "1px solid #888",
                  padding: "5px",
                  textAlign: "center",
                  color: "#666",
                }}
              >
                Kalem bilgisi bulunmamaktadır.
              </td>
            </tr>
          )}
          {showPrices && (
            <tr>
              <td
                colSpan={6}
                style={{
                  border: "1px solid #888",
                  padding: "4px 6px",
                  textAlign: "right",
                  fontWeight: "bold",
                }}
              >
                Toplam
              </td>
              <td
                style={{
                  border: "1px solid #888",
                  padding: "4px 6px",
                  textAlign: "right",
                  fontWeight: "bold",
                }}
              >
                {toplamText}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function BedelVeSureMaddesi({
  maddeNo,
  varyant,
  data,
}: SozlesmeMaddeProps) {
  const toplamText = formatCurrency(data.genelToplam);

  if (varyant === "normal") {
    return (
      <p style={pStyle}>
        <b>Madde {maddeNo} - Sözleşme Türü, Bedeli ve Süresi</b>
        <br />
        <b>{maddeNo}.1</b> Sözleşme Bedeli : KDV Hariç{" "}
        <b>
          <EditableField
            name="genelToplam"
            value={toplamText ? `${toplamText} TL` : ""}
            placeholder="0,00 TL"
          />
        </b>
        <br />
        <b>{maddeNo}.2</b> Sözleşme Türü :{" "}
        <EditableField
          name="sozlesmeTuruAciklama"
          value={
            data.sozlesmeTuruAciklama ||
            "Birim Fiyat / Götürü Bedel Doğrudan Temin Tip Sözleşmesi"
          }
          placeholder="Sözleşme Türü"
        />
        <br />
        <b>{maddeNo}.3</b> Sözleşme Süresi :{" "}
        <EditableField
          name="sozlesmeSuresi"
          value={data.sozlesmeSuresi || data.teslimGun || ""}
          placeholder="Sözleşme süresi..."
        />
      </p>
    );
  }

  return (
    <p style={pStyle}>
      <b>Madde {maddeNo} - Sözleşme Türü, Bedeli ve Süresi</b>
      <br />
      <b>{maddeNo}.1</b> Sözleşme Türü :{" "}
      <EditableField
        name="sozlesmeTuruAciklama"
        value={
          data.sozlesmeTuruAciklama ||
          "Bu sözleşme birim fiyat sözleşme olup, her bir mal/hizmet kaleminin miktarı ile bu kalemler için yüklenici tarafından teklif edilen fiyatların çarpımlarının toplamı üzerinden akdedilmiştir."
        }
        placeholder="Sözleşme türü açıklaması..."
      />
      <br />
      <b>{maddeNo}.2</b> Sözleşme Bedeli : KDV Hariç{" "}
      <b>
        <EditableField
          name="genelToplam"
          value={toplamText ? `${toplamText} TL` : ""}
          placeholder="0,00 TL"
        />
      </b>
      <br />
      <b>{maddeNo}.3</b> Sözleşme Süresi :{" "}
      <EditableField
        name="sozlesmeSuresi"
        value={data.sozlesmeSuresi || data.teslimGun || ""}
        placeholder="Sözleşme süresi..."
      />
    </p>
  );
}

export function EklerMaddesi({ maddeNo }: SozlesmeMaddeProps) {
  return (
    <p style={pStyle}>
      <b>Madde {maddeNo} - Sözleşmenin Ekleri:</b>
      <br />
      İhale dokümanı, bu sözleşmenin eki ve ayrılmaz parçası olup, İdareyi ve
      Yükleniciyi bağlar. Ancak, sözleşme hükümleri ile ihale dokümanını
      oluşturan belgelerdeki hükümler arasında çelişki ya da farklılık olması
      halinde, ihale dokümanında yer alan hükümler esas alınır.
    </p>
  );
}

export function OdemeVeAvansMaddesi({ maddeNo, data }: SozlesmeMaddeProps) {
  return (
    <div style={{ marginBottom: "8px" }}>
      <b>Madde {maddeNo} - Ödeme Yeri ve Şekli</b>
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          marginTop: "4px",
        }}
      >
        <tbody>
          <tr>
            <td style={{ width: "210px", padding: "2px 4px" }}>
              <b>{maddeNo}.1</b> Ödemenin Yapılacağı Yer
            </td>
            <td style={{ padding: "2px 4px" }}>
              :{" "}
              <EditableField
                name="odemeYeri"
                value={data.odemeYeri}
                placeholder="Ödeme yeri..."
              />
            </td>
          </tr>
          <tr>
            <td style={{ width: "210px", padding: "2px 4px" }}>
              <b>{maddeNo}.2</b> Ödeme Şartları
            </td>
            <td style={{ padding: "2px 4px" }}>
              :{" "}
              <EditableField
                name="odemeSartlari"
                value={data.odemeSartlari}
                placeholder="Ödeme şartları..."
              />
            </td>
          </tr>
          <tr>
            <td style={{ width: "210px", padding: "2px 4px" }}>
              <b>{maddeNo}.3</b> Avans Verilmesi Şartları
            </td>
            <td style={{ padding: "2px 4px" }}>
              :{" "}
              <EditableField
                name="avansSartlari"
                value={data.avansSartlari}
                placeholder="Avans şartları..."
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function VergiHarcMaddesi({
  maddeNo,
  varyant,
  data,
}: SozlesmeMaddeProps) {
  if (varyant === "normal") {
    return (
      <p style={pStyle}>
        <b>
          Madde {maddeNo} - Vergi, Resim ve Harçlar ile Sözleşmeyle İlgili Diğer
          Giderler
        </b>
        <br />
        Taahhüdün yerine getirilmesine ilişkin ulaşım, sigorta, vergi, resim ve
        harç giderleri sözleşme bedeline dahildir. İlgili mevzuat uyarınca
        hesaplanacak Katma Değer Vergisi ise sözleşme bedeline dahil olmayıp
        idare tarafından yükleniciye ödenecektir.
      </p>
    );
  }

  return (
    <p style={pStyle}>
      <b>
        Madde {maddeNo} - Vergi, Resim ve Harçlar ile Sözleşmeyle İlgili Diğer
        Giderler
      </b>
      <br />
      <b>{maddeNo}.1</b> Taahhüdün yerine getirilmesine ilişkin ulaşım, sigorta,
      vergi, resim ve harç giderleri sözleşme bedeline dahildir. İlgili mevzuat
      uyarınca hesaplanacak Katma Değer Vergisi ise sözleşme bedeline dahil
      olmayıp idare tarafından yükleniciye ödenecektir.
      <br />
      <b>{maddeNo}.2</b>{" "}
      <EditableField
        name="digerGiderler"
        value={data.digerGiderler}
        placeholder="Diğer giderlere ilişkin şartlar..."
        multiline
      />
    </p>
  );
}

export function TeslimAlmaMaddesi({
  maddeNo,
  varyant,
  data,
}: SozlesmeMaddeProps) {
  const defaultTeslimYeri =
    varyant === "alternatif" ? getKurum(data) : undefined;

  return (
    <p style={pStyle}>
      <b>
        Madde {maddeNo} - Malın/İşin Teslim Alma Şekil ve Şartları ile Teslim
        Programı
      </b>
      <br />
      <b>{maddeNo}.1</b> Malın teslim edilme/işin yapılma yeri veya yerleri:{" "}
      <EditableField
        name="malTeslimYeri"
        value={data.malTeslimYeri ?? defaultTeslimYeri}
        placeholder="Teslim yeri..."
        multiline
      />
      <br />
      <b>{maddeNo}.2</b> İşe başlama tarihi:{" "}
      <EditableField
        name="iseBaslamaTarihi"
        value={data.iseBaslamaTarihi}
        placeholder="İşe başlama tarihi..."
        multiline
      />
      <br />
      <b>{maddeNo}.3</b> Teslim programı ve teslim tarihi:{" "}
      <EditableField
        name="teslimProgrami"
        value={data.teslimProgrami}
        placeholder="Teslim programı ve tarihi..."
        multiline
      />
    </p>
  );
}

export function MontajDestekMaddesi({ maddeNo, data }: SozlesmeMaddeProps) {
  return (
    <p style={pStyle}>
      <b>
        Madde {maddeNo} - Montaj, İşletmeye Alma, Eğitim, Bakım-Onarım, Yedek
        Parça Gibi Destek Hizmetlerine Ait Şartlar
      </b>
      <br />
      <EditableField
        name="destekHizmetleri"
        value={data.destekHizmetleri}
        placeholder="Destek hizmetlerine ait şartlar..."
        multiline
      />
    </p>
  );
}

export function TeminatMaddesi({
  maddeNo,
  varyant,
  data,
}: SozlesmeMaddeProps) {
  const baslik =
    varyant === "normal"
      ? "Kesin Teminat Miktarı ve İadesine İlişkin Şartlar:"
      : "Teminata İlişkin Hükümler:";

  return (
    <p style={pStyle}>
      <b>
        Madde {maddeNo} - {baslik}
      </b>
      <br />
      <EditableField
        name="iadeSartlari"
        value={data.iadeSartlari}
        placeholder="Teminat ve iade şartları..."
        multiline
      />
    </p>
  );
}

export function OdemeSartlariMaddesi({
  maddeNo,
  varyant,
  data,
}: SozlesmeMaddeProps) {
  if (varyant === "alternatif") {
    const kurum = getKurum(data);
    const kalemSayisi = data.kalemSayisi || data.ihtiyacKalemleri?.length || 1;
    const isinAdi = getIsinAdi(data) || "............";

    const default11_1 = `Sözleşme bedeli (ilave işler nedeniyle meydana gelebilecek artışlara ilişkin bedel dâhil) ${kurum}'DE ve Genel Şartnamenin hatalı, kusurlu ve eksik işlere ilişkin 32 nci maddesi hükümleri saklı kalmak kaydıyla aşağıda öngörülen plan ve şartlar çerçevesinde ödenecektir. ${kalemSayisi} kalem ${isinAdi} ödemeleri ............................ tarafından yapılacaktır. Bunun dışında çıkacak arızalara yüklenici 24 saat içinde müdahale edecektir.`;
    const default11_2 =
      "Yüklenici iş programına göre daha fazla iş yaparsa, İdare bu fazla işin bedelini imkân bulduğu takdirde öder.";
    const default11_3 =
      "Yüklenici yapılan işe ilişkin hak ediş ve alacaklarını idarenin yazılı izni olmaksızın başkalarına devir veya temlik edemez. Temliknamelerin noterlikçe düzenlenmesi ve idare tarafından istenilen kayıt ve şartları taşıması zorunludur.";

    return (
      <div style={{ marginBottom: "8px", textAlign: "justify" }}>
        <b>Madde {maddeNo} - Ödeme Yeri ve Şartları</b>
        <p style={{ ...pStyle, marginTop: "4px", marginBottom: "4px" }}>
          <b>{maddeNo}.1</b>{" "}
          <EditableField
            name="odemeYeri"
            value={data.odemeYeri || default11_1}
            placeholder="Ödeme yeri ve şartları..."
            multiline
          />
        </p>
        <p style={{ ...pStyle, marginBottom: "4px" }}>
          <b>{maddeNo}.2</b>{" "}
          <EditableField
            name="odemeSartlari"
            value={data.odemeSartlari || default11_2}
            placeholder="Ödeme koşulları..."
            multiline
          />
        </p>
        <p style={{ ...pStyle, marginBottom: 0 }}>
          <b>{maddeNo}.3</b>{" "}
          <EditableField
            name="odemeSartlari2"
            value={data.odemeSartlari2 || default11_3}
            placeholder="Temlik ve devir şartları..."
            multiline
          />
        </p>
      </div>
    );
  }

  return (
    <div style={{ marginBottom: "8px" }}>
      <b>Madde {maddeNo} - Ödeme Yeri ve Şartları</b>
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          marginTop: "4px",
        }}
      >
        <tbody>
          <tr>
            <td style={{ width: "210px", padding: "2px 4px" }}>
              <b>{maddeNo}.1</b> Ödeme Yeri
            </td>
            <td style={{ padding: "2px 4px" }}>
              :{" "}
              <EditableField
                name="odemeYeri"
                value={data.odemeYeri}
                placeholder="Ödeme yeri..."
              />
            </td>
          </tr>
          <tr>
            <td style={{ width: "210px", padding: "2px 4px" }}>
              <b>{maddeNo}.2</b> Ödeme koşulları ve zamanı
            </td>
            <td style={{ padding: "2px 4px" }}>
              :{" "}
              <EditableField
                name="odemeSartlari"
                value={data.odemeSartlari}
                placeholder="Ödeme koşulları ve zamanı..."
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function AvansMaddesi({ maddeNo, data }: SozlesmeMaddeProps) {
  return (
    <p style={pStyle}>
      <b>Madde {maddeNo} - Avans Verilmesi Şartları ve Miktarı</b>
      <br />
      <b>{maddeNo}.1</b> Yükleniciye taahhüdün gerçekleştirilmesi sırasında
      avans verilmeyecektir.
      <br />
      <b>{maddeNo}.2</b>{" "}
      <EditableField
        name="avansSartlari"
        value={data.avansSartlari}
        placeholder="Avans şartları..."
      />
    </p>
  );
}

export function FiyatFarkiMaddesi({ maddeNo, data }: SozlesmeMaddeProps) {
  return (
    <p style={pStyle}>
      <b>Madde {maddeNo} - Fiyat Farkı</b>
      <br />
      <b>{maddeNo}.1</b> Fiyat farkı hesaplanmayacaktır. Ancak, mücbir sebepler
      veya idareden kaynaklanan nedenlerle işin bitim tarihinin süre uzatımı
      verilmek suretiyle uzatılması halinde, yürürlükte bulunan fiyat farkına
      ilişkin esaslar dikkate alınarak fiyat farkı hesaplanacaktır.
      <br />
      <EditableField
        name="fiyatFarki"
        value={data.fiyatFarki}
        placeholder="Ek fiyat farkı hükümleri..."
        multiline
      />
      <br />
      <b>{maddeNo}.2</b> Sözleşmede yer alan fiyat farkına ilişkin esas ve
      usullerde sözleşme imzalandıktan sonra değişiklik yapılamaz.
    </p>
  );
}

export function AltYukleniciMaddesi({ maddeNo }: SozlesmeMaddeProps) {
  return (
    <p style={pStyle}>
      <b>Madde {maddeNo} - Alt Yüklenicilere İlişkin Bilgiler ve Sorumluluklar</b>
      <br />
      Bu işte alt yüklenici çalıştırılmayacak ve işlerin tamamı Yüklenicinin
      kendisi tarafından yapılacaktır.
    </p>
  );
}

export function UymayanIslerMaddesi({ maddeNo }: SozlesmeMaddeProps) {
  return (
    <p style={pStyle}>
      <b>Madde {maddeNo} - Sözleşme ve Eklerine Uymayan İşler</b>
      <br />
      Yüklenici teslim, özellik ve durumu, sözleşme ve şartnamelere uymayan,
      eksik ve kusurlu oldukları tespit edilen mal/hizmeti, İdarenin talimatı
      ile belirlenen süre içinde bedelsiz olarak değiştirmek veya düzeltmek
      zorundadır. Bundan dolayı bir gecikme olursa bu sözleşmenin gecikme
      cezasına ilişkin hükümleri uygulanır.
    </p>
  );
}

export function GecikmeCezasiMaddesi({
  maddeNo,
  sureUzatimiMaddeNo,
  varyant,
  data,
}: SozlesmeMaddeProps) {
  const refNo = sureUzatimiMaddeNo && sureUzatimiMaddeNo > 0
    ? sureUzatimiMaddeNo
    : maddeNo + 1;

  if (varyant === "normal") {
    return (
      <div style={{ marginBottom: "8px" }}>
        <p style={pStyle}>
          <b>Madde {maddeNo} - Gecikme Halinde Alınacak Cezalar</b>
          <br />
          İdare tarafından sözleşmenin {refNo} inci maddesinde belirtilen süre
          uzatımı halleri hariç, iş zamanında bitirilmediği/mal teslim
          edilmediği takdirde geçen her takvim günü için Yükleniciye yapılacak
          ödemelerden sözleşme bedeli üzerinden binde{" "}
          <b>
            <EditableField
              name="gecikmeCezaOrani"
              value={data.gecikmeCezaOrani}
              placeholder="5"
            />
          </b>{" "}
          oranında gecikme cezası kesilecektir. Kesilecek toplam ceza tutarı
          hiçbir şekilde ihale bedelini aşamaz.
        </p>
        <p style={pStyle}>
          Gecikme cezası yükleniciye ayrıca protesto çekmeye gerek kalmaksızın
          ödemelerden kesilir. Bu cezanın ödemelerden karşılanamaması halinde
          yükleniciden ayrıca tahsil edilir.
        </p>
        <p style={{ ...pStyle, marginBottom: 0 }}>
          Bu gecikme ihtarın Yükleniciye tebliğinden itibaren 20 günü geçtiği
          takdirde idare sözleşmeyi fesih edecektir.
        </p>
      </div>
    );
  }

  return (
    <p style={pStyle}>
      <b>Madde {maddeNo} - Cezalar ve Sözleşmenin Feshi</b>
      <br />
      <b>{maddeNo}.1</b> İdare tarafından sözleşmenin {refNo} inci maddesinde
      belirtilen süre uzatımı halleri hariç, iş zamanında bitirilmediği/mal
      teslim edilmediği takdirde geçen her takvim günü için Yükleniciye yapılacak
      ödemelerden sözleşme bedeli üzerinden binde{" "}
      <b>
        <EditableField
          name="gecikmeCezaOrani"
          value={data.gecikmeCezaOrani}
          placeholder="5"
        />
      </b>{" "}
      oranında gecikme cezası uygulanacaktır. Uygulanacak toplam ceza tutarı
      hiçbir şekilde ihale bedelini aşamaz.
      <br />
      <b>{maddeNo}.2</b> Gecikme cezası yükleniciye ayrıca protesto çekmeye
      gerek kalmaksızın ödemelerden kesilir. Bu cezanın ödemelerden
      karşılanamaması halinde yükleniciden ayrıca tahsil edilir.
      <br />
      <b>{maddeNo}.3</b> İhtarda belirtilen sürenin bitmesine rağmen aynı
      durumun devam etmesi, Yüklenicinin 4735 sayılı Kanunun 25 inci maddesinde
      sayılan yasak fiil veya davranışlarda bulunduğunun tespit edilmesi veya
      mücbir sebep halleri dışında mali acz içinde bulunması nedeniyle
      taahhüdünü yerine getiremeyeceğini gerekçeleri ile birlikte İdareye yazılı
      olarak bildirmesi halinde, ayrıca protesto çekmeye gerek kalmaksızın
      sözleşme tek taraflı feshedilir.
    </p>
  );
}

export function SureUzatimiMaddesi({
  maddeNo,
  varyant,
  data,
}: SozlesmeMaddeProps) {
  if (varyant === "normal") {
    return (
      <p style={pStyle}>
        <b>
          Madde {maddeNo} - Mücbir Sebepler ve Süre Uzatımı Verilebilme Şartları
        </b>
        <br />
        Mücbir sebepler dışında yüklenici süre uzatımı talebinde bulunamaz.
        Mücbir sebepler 4735 sayılı Kamu İhale Sözleşmeleri Kanununun 10.
        maddesinde belirtilen sebeplerdir.
      </p>
    );
  }

  return (
    <p style={pStyle}>
      <b>Madde {maddeNo} - Süre Uzatımı Verilebilecek Haller ve Şartları</b>
      <br />
      <b>{maddeNo}.1</b> Mücbir sebepler, 4735 sayılı Kamu İhale Sözleşmeleri
      Kanununun 10. maddesinde belirtilen sebeplerdir. Mücbir sebepler nedeniyle
      Yükleniciye süre uzatımı verilebilir.
      <br />
      <b>{maddeNo}.2</b>{" "}
      <EditableField
        name="sureUzatimi"
        value={data.sureUzatimi}
        placeholder="Ek süre uzatımı şartları..."
        multiline
      />
    </p>
  );
}

export function YukleniciYukumlulukleriMaddesi({
  maddeNo,
  varyant,
  data,
}: SozlesmeMaddeProps) {
  const kalemSayisi = data.kalemSayisi || data.ihtiyacKalemleri?.length || 1;
  const isinAdi = getIsinAdi(data) || "............";
  const defaultText =
    varyant === "alternatif"
      ? `İş yerinin korunması ve sigortalanması yüklenicinin sorumluluğundadır. ${kalemSayisi} kalem ${isinAdi} esnasında iş yerine zarar verilmeyecektir. Verilen zarar yüklenici tarafından tanzim edilecektir.`
      : undefined;

  return (
    <p style={pStyle}>
      <b>Madde {maddeNo} - Yüklenicinin Yükümlülükleri</b>
      <br />
      <EditableField
        name="yukleniciYukumlulukleri"
        value={data.yukleniciYukumlulukleri || defaultText}
        placeholder="Yüklenicinin yükümlülükleri..."
        multiline
      />
    </p>
  );
}

export function YukleniciFesihMaddesi({ maddeNo }: SozlesmeMaddeProps) {
  return (
    <p style={pStyle}>
      <b>Madde {maddeNo} - Yüklenicinin Sözleşmeyi Feshetmesi</b>
      <br />
      Yüklenicinin, sözleşme yapıldıktan sonra mücbir sebep halleri dışında,
      malî acz içinde bulunması nedeniyle taahhüdünü yerine getiremeyeceğini
      gerekçeleri ile birlikte İdareye yazılı olarak bildirmesi halinde, ayrıca
      protesto çekmeye gerek kalmaksızın kesin teminat ve varsa ek kesin
      teminatlar gelir kaydedilir ve sözleşme feshedilerek hesabı genel
      hükümlere göre tasfiye edilir.
    </p>
  );
}

export function SozlesmeDegisikligiMaddesi({ maddeNo }: SozlesmeMaddeProps) {
  return (
    <p style={pStyle}>
      <b>Madde {maddeNo} - Sözleşmede Değişiklik Yapılması</b>
      <br />
      <b>{maddeNo}.1</b> Sözleşme bedelinin aşılmaması ve İdare ile Yüklenicinin
      karşılıklı olarak anlaşması kaydıyla; işin yapılma veya teslim yeri, işin
      süresinden önce yapılması veya teslim edilmesi kaydıyla işin süresi ve bu
      süreye uygun olarak ödeme şartlarına ait hususlarda sözleşme hükümlerinde
      değişiklik yapılabilir.
      <br />
      <b>{maddeNo}.2</b> Bu hallerin dışında sözleşme hükümlerinde değişiklik
      yapılamaz ve ek sözleşme düzenlenemez.
    </p>
  );
}

export function DenetimMuayeneMaddesi({
  maddeNo,
  varyant,
  data,
}: SozlesmeMaddeProps) {
  if (varyant === "normal") {
    return (
      <p style={pStyle}>
        <b>
          Madde {maddeNo} - Denetim Muayene ve Kabul İşlemlerine İlişkin Şartlar
        </b>
        <br />
        Denetim Muayene ve Kabul İşlemlerine Dair Yönetmelik çerçevesinde
        idarece yapılacaktır.
      </p>
    );
  }

  return (
    <p style={pStyle}>
      <b>
        Madde {maddeNo} - Denetim Muayene ve Kabul İşlemlerine İlişkin Şartlar
      </b>
      <br />
      <b>{maddeNo}.1</b> Denetim Muayene ve Kabul İşlemlerine Dair Yönetmelik
      çerçevesinde idarece yapılacaktır.
      <br />
      <b>{maddeNo}.2</b>{" "}
      <EditableField
        name="muayene"
        value={data.muayene}
        placeholder="Ek muayene ve kabul şartları..."
        multiline
      />
    </p>
  );
}

export function DigerHususlarMaddesi({ maddeNo, data }: SozlesmeMaddeProps) {
  return (
    <p style={pStyle}>
      <b>Madde {maddeNo} - Diğer Hususlar:</b>
      <br />
      <EditableField
        name="digerHususlar"
        value={data.digerHususlar}
        placeholder="Diğer hususlar..."
        multiline
      />
    </p>
  );
}

export function AnlasmazliklarMaddesi({ maddeNo, data }: SozlesmeMaddeProps) {
  const mahkeme =
    data.mahkemeAdi || data.kurumIlce || getKurum(data);

  return (
    <p style={pStyle}>
      <b>Madde {maddeNo} - Anlaşmazlıkların Çözümü:</b>
      <br />
      Anlaşmazlıkların çözümü konusunda{" "}
      <EditableField
        name="mahkemeAdi"
        value={mahkeme}
        placeholder="Yetkili Mahkeme"
      />{" "}
      Mahkemeleri ve İcra Daireleri yetkilidir.
    </p>
  );
}

export function YururlukMaddesi({
  maddeNo,
  toplamMadde,
  varyant,
  data,
}: SozlesmeMaddeProps) {
  return (
    <p style={{ ...pStyle, marginBottom: "16px" }}>
      <b>Madde {maddeNo} - Yürürlük:</b>
      <br />
      İşbu sözleşme {toplamMadde} maddeden ibaret olup, İdare ve Yüklenici
      tarafından tam olarak okunup anlaşıldıktan sonra{" "}
      <b>
        <DateEditableField
          name="sozlesmeTarihi"
          value={data.sozlesmeTarihi || data.dosyaTarihi || data.tarih}
          placeholder="GG.AA.YYYY"
        />
      </b>{" "}
      tarihinde{" "}
      {varyant === "alternatif" ? (
        <b>
          <EditableField
            name="nushaSayisi"
            value={data.nushaSayisi !== undefined && data.nushaSayisi !== null ? String(data.nushaSayisi) : undefined}
            placeholder="....."
          />
        </b>
      ) : (
        <span>{data.nushaSayisi || "....."}</span>
      )}{" "}
      nüsha olarak imza altına alınmıştır.
    </p>
  );
}

/* ------------------------------------------------------------------ */
/*  Madde Sözlüğü ve Varyant Dizileri                                 */
/* ------------------------------------------------------------------ */

export const SOZLESME_MADDE_COMPONENTS: Record<
  SozlesmeMaddeKey,
  React.ComponentType<SozlesmeMaddeProps>
> = {
  taraflar: TaraflarMaddesi,
  bilgiler: BilgilerMaddesi,
  dil: SozlesmeDiliMaddesi,
  tanimlar: TanimlarMaddesi,
  isinNiteligi: IsinNiteligiMaddesi,
  bedelVeSure: BedelVeSureMaddesi,
  ekler: EklerMaddesi,
  odemeVeAvans: OdemeVeAvansMaddesi,
  vergiHarc: VergiHarcMaddesi,
  teslimAlma: TeslimAlmaMaddesi,
  montajDestek: MontajDestekMaddesi,
  teminat: TeminatMaddesi,
  odemeSartlari: OdemeSartlariMaddesi,
  avans: AvansMaddesi,
  fiyatFarki: FiyatFarkiMaddesi,
  altYuklenici: AltYukleniciMaddesi,
  uymayanIsler: UymayanIslerMaddesi,
  gecikmeCezasi: GecikmeCezasiMaddesi,
  sureUzatimi: SureUzatimiMaddesi,
  yukleniciYukumlulukleri: YukleniciYukumlulukleriMaddesi,
  yukleniciFesih: YukleniciFesihMaddesi,
  sozlesmeDegisikligi: SozlesmeDegisikligiMaddesi,
  denetimMuayene: DenetimMuayeneMaddesi,
  digerHususlar: DigerHususlarMaddesi,
  anlasmazliklar: AnlasmazliklarMaddesi,
  yururluk: YururlukMaddesi,
};

export const SOZLESME_VARYANT_MADDELERI: Record<
  SozlesmeVaryanti,
  SozlesmeMaddeKey[]
> = {
  // Normal sözleşme (16 madde)
  normal: [
    "taraflar",
    "bilgiler",
    "tanimlar",
    "isinNiteligi",
    "bedelVeSure",
    "ekler",
    "odemeVeAvans",
    "vergiHarc",
    "montajDestek",
    "teminat",
    "gecikmeCezasi",
    "sureUzatimi",
    "denetimMuayene",
    "digerHususlar",
    "anlasmazliklar",
    "yururluk",
  ],
  // Uzun sözleşme (23 madde)
  uzun: [
    "taraflar",
    "bilgiler",
    "dil",
    "tanimlar",
    "isinNiteligi",
    "bedelVeSure",
    "vergiHarc",
    "ekler",
    "teslimAlma",
    "teminat",
    "odemeSartlari",
    "avans",
    "fiyatFarki",
    "altYuklenici",
    "uymayanIsler",
    "gecikmeCezasi",
    "sureUzatimi",
    "yukleniciYukumlulukleri",
    "sozlesmeDegisikligi",
    "denetimMuayene",
    "digerHususlar",
    "anlasmazliklar",
    "yururluk",
  ],
  // Alternatif detaylı sözleşme (24 madde)
  alternatif: [
    "taraflar",
    "bilgiler",
    "dil",
    "tanimlar",
    "isinNiteligi",
    "bedelVeSure",
    "vergiHarc",
    "ekler",
    "teslimAlma",
    "teminat",
    "odemeSartlari",
    "avans",
    "fiyatFarki",
    "altYuklenici",
    "uymayanIsler",
    "gecikmeCezasi",
    "sureUzatimi",
    "yukleniciYukumlulukleri",
    "yukleniciFesih",
    "sozlesmeDegisikligi",
    "denetimMuayene",
    "digerHususlar",
    "anlasmazliklar",
    "yururluk",
  ],
};
