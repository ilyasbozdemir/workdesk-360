import React from "react";
import { DocumentLayout } from "../../document/DocumentLayout";
import { EditableField } from "../../document/EditableField";
import { DateEditableField } from "../../document/ApprovalSignature";
import { OdemeYazisiData } from "./OdemeYazisi.schema";

interface Props {
  data?: Partial<OdemeYazisiData> & Record<string, any>;
  pageSize?: "A4" | "A3";
  orientation?: "portrait" | "landscape";
  hideHeader?: boolean;
  hideFooter?: boolean;
}

function findMuhasebeFromCommission(data: Record<string, any>): {
  ad: string;
  unvan: string;
} | null {
  const pools = [
    data.komisyon,
    data.komisyonUyeleri,
    data.muayeneKomisyonu,
    data.muayeneKabulKomisyonu,
    data.gorevliler,
    data.gorevlendirilenler,
  ];
  for (const pool of pools) {
    if (!Array.isArray(pool)) continue;
    for (const member of pool) {
      if (!member || typeof member !== "object") continue;
      const roleText = `${member.gorev || ""} ${member.gorevi || ""} ${member.rol || ""} ${member.unvan || ""} ${member.komisyon_turu || ""}`
        .toLocaleLowerCase("tr-TR");
      if (roleText.includes("muhasebe") || roleText.includes("sayman")) {
        const ad = String(member.adSoyad || member.ad_soyad || member.name || "").trim();
        const unvan = String(member.unvan || member.title || "").trim();
        if (ad) return { ad, unvan };
      }
    }
  }
  return null;
}

export const OdemeYazisi: React.FC<Props> = ({
  data = {},
  pageSize = "A4",
  orientation = "portrait",
  hideHeader = false,
  hideFooter = false,
}) => {
  const evrakNo = data.evrakSayisi || data.evrakNo || "";
  const tarih = data.dosyaTarihi || data.tarih || "";
  const makam =
    data.makamAdi ||
    data.sunulacakMakamAdi ||
    (data.kurumAdi ? `${data.kurumAdi} Başkanlık Makamına` : "");
  const neyimizin = data.neyimizin || "İdaremizce";
  const isinAdi = data.isinAdi || data.dosyaKonusu || "";

  const parsedPrefs = (() => {
    const raw = (data as any).sablonTercihleri ?? (data as any).sablon_tercihleri;
    if (!raw) return null;
    if (typeof raw === "string") {
      try {
        return JSON.parse(raw);
      } catch {
        return null;
      }
    }
    return typeof raw === "object" ? raw : null;
  })();
  const firstTutanak =
    Array.isArray(parsedPrefs?.kabulTutanaklari) && parsedPrefs.kabulTutanaklari.length > 0
      ? parsedPrefs.kabulTutanaklari[0]
      : null;

  const rawToplam =
    data.kdvDahilToplam ??
    firstTutanak?.tutar ??
    data.genelToplam ??
    data.toplamTutar ??
    data.tutar ??
    "";
  const kdvDahilToplam =
    typeof rawToplam === "number"
      ? rawToplam.toLocaleString("tr-TR", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
      : String(rawToplam || "");

  const harcamaKalemi = data.harcamaKalemi || data.butceKodu || "";

  const winnerFirm =
    data.winnerFirm && typeof data.winnerFirm === "object"
      ? data.winnerFirm
      : null;
  const firma =
    data.yukleniciFirma ||
    data.kazananFirma ||
    data.firmaUnvani ||
    data.firmaUnvan ||
    winnerFirm?.unvan ||
    "";

  const commissionMuhasebe = findMuhasebeFromCommission(data as Record<string, any>);
  const sunanAdi =
    data.muhasebeYetkilisiAdi ||
    data.muhasebeYetkilisi ||
    commissionMuhasebe?.ad ||
    data.hazirlayanPersonelAdi ||
    "";
  const sunanUnvan =
    data.muhasebeYetkilisiUnvan ||
    commissionMuhasebe?.unvan ||
    data.hazirlayanPersonelUnvan ||
    "";

  const showOlur = data.olurGoster !== false;
  const onayTarihi = data.onayTarihi || tarih;
  const baskanAdi =
    data.baskanAdi || data.onaylayanPersonelAdi || data.harcamaYetkilisiAdi || "";
  const baskanUnvan =
    data.baskanUnvan || data.onaylayanPersonelUnvan || data.harcamaYetkilisiUnvani || "";

  return (
    <DocumentLayout
      data={data as any}
      hideHeader={hideHeader}
      hideFooter={hideFooter}
      pageSize={pageSize}
      orientation={orientation}
      pageNumber={1}
      totalPages={1}
    >
      <div
        style={{
          width: "100%",
          fontFamily: "'Times New Roman', Times, serif",
          fontSize: "12pt",
          color: "#000",
          lineHeight: 1.5,
        }}
      >
        <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: "28px" }}>
          <tbody>
            <tr>
              <td style={{ width: "65%", padding: "2px 0", verticalAlign: "top" }}>
                Sayı&nbsp;&nbsp;&nbsp;:&nbsp;
                <EditableField name="evrakSayisi" value={evrakNo} placeholder="Evrak Sayısı" />
              </td>
              <td style={{ width: "35%", textAlign: "right", padding: "2px 0", verticalAlign: "top" }}>
                Tarih :&nbsp;
                <DateEditableField name="dosyaTarihi" value={tarih} placeholder="GG/AA/YYYY" />
              </td>
            </tr>
            <tr>
              <td style={{ padding: "2px 0", verticalAlign: "top" }}>
                Konu&nbsp;&nbsp;:&nbsp;Ödeme
              </td>
              <td />
            </tr>
          </tbody>
        </table>

        <div
          style={{
            textAlign: "center",
            margin: "42px 0 30px",
            fontSize: "11.5pt",
          }}
        >
          <EditableField name="makamAdi" value={makam} placeholder="Sunulacak Makam" />
        </div>

        <div
          style={{
            textAlign: "justify",
            textIndent: "1.5cm",
            marginBottom: "18px",
            lineHeight: 1.6,
          }}
        >
          <EditableField name="neyimizin" value={neyimizin} placeholder="İdaremizce" /> alımı yapılan{" "}
          <strong>
            <EditableField name="isinAdi" value={isinAdi} placeholder="İşin Adı" />
          </strong>{" "}
          işine ait tahakkuk eden fatura ilişikte gönderilmiştir.
        </div>

        <div
          style={{
            textAlign: "justify",
            textIndent: "1.5cm",
            marginBottom: "38px",
            lineHeight: 1.6,
          }}
        >
          Söz konusu alımın bedeli olan KDV dahil{" "}
          <strong>
            <EditableField name="kdvDahilToplam" value={kdvDahilToplam} placeholder="0,00" />
          </strong>{" "}
          TL'nin{" "}
          <strong>
            <EditableField name="harcamaKalemi" value={harcamaKalemi} placeholder="Harcama Kalemi" />
          </strong>{" "}
          - harcama kaleminden, alacaklısı{" "}
          <strong>
            <EditableField name="yukleniciFirma" value={firma} placeholder="Alacaklı Firma" />
          </strong>{" "}
          in hesabına havale edilmesini rica ederim.
        </div>

        <div
          style={{
            width: "100%",
            display: "flex",
            justifyContent: "flex-end",
            marginTop: "36px",
            marginBottom: "36px",
          }}
        >
          <div style={{ minWidth: "240px", textAlign: "center", lineHeight: 1.4 }}>
            <div>
              <EditableField
                name="muhasebeYetkilisiAdi"
                value={sunanAdi}
                placeholder="Muhasebe Yetkilisi"
              />
            </div>
            <div>
              <EditableField
                name="muhasebeYetkilisiUnvan"
                value={sunanUnvan}
                placeholder="Ünvanı"
              />
            </div>
          </div>
        </div>

        {showOlur && (
          <div
            style={{
              marginTop: "42px",
              textAlign: "center",
              lineHeight: 1.4,
              breakInside: "avoid",
              pageBreakInside: "avoid",
            }}
          >
            <div>OLUR</div>
            <div>
              <DateEditableField name="onayTarihi" value={onayTarihi} placeholder="GG/AA/YYYY" />
            </div>
            <br />
            <br />
            <div>
              <EditableField name="baskanAdi" value={baskanAdi} placeholder="Yetkili Adı Soyadı" />
            </div>
            <div>
              <EditableField name="baskanUnvan" value={baskanUnvan} placeholder="Ünvanı" />
            </div>
          </div>
        )}
      </div>
    </DocumentLayout>
  );
};
