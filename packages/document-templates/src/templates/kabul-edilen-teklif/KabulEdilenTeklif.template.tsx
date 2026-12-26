import React from "react";
import { DocumentLayout } from "../../document/DocumentLayout";
import { EditableField } from "../../document/EditableField";
import { DateEditableField } from "../../document/ApprovalSignature";
import {
  DEFAULT_LIMITS,
  LANDSCAPE_LIMITS,
  paginateData,
} from "../../document/DynamicPaginatedTable";
import { GLOBAL_THEME } from "../../theme.config";
import { DocumentTable } from "../../document/DocumentTable";
import { cleanKanunMaddesi } from "../../utils/textHelpers";
import { KabulEdilenTeklifType } from "./KabulEdilenTeklif.schema";

interface KabulEdilenTeklifProps {
  data?: Partial<KabulEdilenTeklifType> & Record<string, any>;
  pageSize?: "A4" | "A3";
  orientation?: "portrait" | "landscape";
  firstPageLimit?: number;
  middlePageLimit?: number;
  lastPageLimit?: number;
}

export function KabulEdilenTeklif({
  data = {},
  pageSize = "A4",
  orientation = "portrait",
  firstPageLimit,
  middlePageLimit,
  lastPageLimit,
}: KabulEdilenTeklifProps) {
  const columns: any[] = [
    { key: "siraNo", label: "Sıra No", width: "7%", align: "center" },
    { key: "kodu", label: "Malzeme Kodu", width: "13%", align: "center" },
    { key: "malzemeAdi", label: "Malzeme Adı", width: "26%", align: "left" },
    { key: "ozelligi", label: "Özelliği", width: "18%", align: "left" },
    { key: "birimi", label: "Birimi", width: "8%", align: "center" },
    {
      key: "enDusukFiyat",
      label: "Birim Fiyat",
      width: "12%",
      align: "right",
    },
    { key: "miktar", label: "Miktar", width: "6%", align: "right" },
    { key: "toplamBedel", label: "Tutar", width: "10%", align: "right" },
  ];

  const fLimit = firstPageLimit ?? (data as any).firstPageLimit;
  const mLimit = middlePageLimit ?? (data as any).middlePageLimit;
  const lLimit = lastPageLimit ?? (data as any).lastPageLimit;

  const limits = {
    firstPage: fLimit !== undefined && fLimit !== null
      ? Number(fLimit)
      : (orientation === "landscape"
        ? LANDSCAPE_LIMITS.firstPage
        : DEFAULT_LIMITS.firstPage),
    middle: mLimit !== undefined && mLimit !== null
      ? Number(mLimit)
      : (orientation === "landscape"
        ? LANDSCAPE_LIMITS.middle
        : DEFAULT_LIMITS.middle),
    lastPage: lLimit !== undefined && lLimit !== null
      ? Number(lLimit)
      : (orientation === "landscape"
        ? LANDSCAPE_LIMITS.lastPage
        : DEFAULT_LIMITS.lastPage),
  };

  const items = (data.ihtiyacKalemleri || []).map((k: any, idx: number) => ({
    ...k,
    siraNo: k.siraNo || idx + 1,
    kodu: k.kodu || k.tasinir_kodu || "",
    malzemeAdi: k.malzemeAdi || k.kalem_adi || "",
    ozelligi: k.ozelligi || k.aciklama || "",
    birimi: k.birimi || k.birim || "",
    miktar: k.miktar ?? "",
    enDusukFiyat: k.enDusukFiyat || k.birimFiyat || "",
    toplamBedel: k.toplamBedel || k.toplamTutar || "",
  }));

  const pages = paginateData(items, limits);
  const teslimGunu = data.teslimGun || data.teslimGunu || "";
  const winnerFirm =
    data.winnerFirm && typeof data.winnerFirm === "object"
      ? data.winnerFirm
      : null;
  const yuklenici =
    data.yukleniciFirma ||
    data.kazananFirma ||
    data.firmaUnvani ||
    data.firmaUnvan ||
    winnerFirm?.unvan ||
    "";
  const yukleniciAdresi =
    data.yukleniciAdresi ||
    data.firmaAdresi ||
    winnerFirm?.adres ||
    "";
  const yukleniciIlce =
    data.yukleniciIlce ||
    data.firmaIlce ||
    winnerFirm?.ilce ||
    "";
  const yukleniciIl =
    data.yukleniciIl ||
    data.firmaIl ||
    winnerFirm?.il ||
    "";
  const kanunMaddesi = cleanKanunMaddesi(
    data.kanunMaddesi || data.teminSekli || data.ihaleUsulu || data.ihaleSekli,
  );
  const kurumAdi = data.kurumAdi || "";
  const teslimAdresi = data.teslimAdresi || data.teslimYeri || kurumAdi;
  const defaultKonu = "Kabul Edilen Teklif";
  const yetkiliAdi =
    data.baskanAdi ||
    data.onaylayanPersonelAdi ||
    data.harcamaYetkilisiAdi ||
    data.hazirlayanPersonelAdi ||
    "";
  const yetkiliUnvan =
    data.baskanUnvan ||
    data.onaylayanPersonelUnvan ||
    data.harcamaYetkilisiUnvani ||
    data.hazirlayanPersonelUnvan ||
    "";

  const defaultGovdeMetni =
    `Aşağıdaki listede belirtilen ihtiyacın 4734 sayılı Kanun'un ${kanunMaddesi} maddesi gereğince piyasa araştırması sırasında verdiğiniz fiyatı dikkate alarak, doğrudan temin usulü ile firmanızdan satın alınmasına karar verilmiştir. Malı/Hizmeti ${teslimGunu} gün içinde mesai saatleri dahilinde ${teslimAdresi} adresine teslim etmenizi rica ederiz.`;

  const genelToplam = data.genelToplam || data.toplamBedel || data.toplamTutar || "";

  return (
    <>
      {pages.map((pageItems, pageIdx) => {
        const isFirstPage = pageIdx === 0;
        const isLastPage = pageIdx === pages.length - 1;

        return (
          <DocumentLayout
            key={pageIdx}
            data={data as any}
            hideFooter={false}
            pageSize={pageSize}
            orientation={orientation}
            pageNumber={pageIdx + 1}
            totalPages={pages.length}
            hideHeader={!isFirstPage}
          >
            {isFirstPage && (
              <>
                <table
                  style={{
                    width: "100%",
                    borderCollapse: "collapse",
                    marginBottom: "18px",
                  }}
                >
                  <tbody>
                    <tr>
                      <td style={{ padding: "2px 0", fontSize: "11pt" }}>
                        Sayı&nbsp;&nbsp;:{" "}
                        <EditableField
                          name="evrakSayisi"
                          value={data.evrakSayisi}
                          placeholder="Evrak Sayısı"
                        />
                      </td>
                      <td
                        style={{
                          padding: "2px 0",
                          fontSize: "11pt",
                          textAlign: "right",
                        }}
                      >
                        <DateEditableField
                          name="dosyaTarihi"
                          value={data.dosyaTarihi || data.tarih}
                        />
                      </td>
                    </tr>
                    <tr>
                      <td
                        colSpan={2}
                        style={{
                          padding: "2px 0",
                          fontSize: "11pt",
                        }}
                      >
                        Konu&nbsp;&nbsp;:{" "}
                        <EditableField
                          name="dosyaKonusu"
                          value={defaultKonu}
                          placeholder="Konu"
                        />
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
                    placeholder="Yüklenici Firma Adı"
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

                <div
                  style={{
                    textAlign: "justify",
                    textIndent: "1.5cm",
                    marginBottom: "24px",
                    lineHeight: 1.6,
                    fontSize: "11pt",
                    whiteSpace: "pre-line",
                  }}
                >
                  <EditableField
                    name="govdeMetni"
                    value={data.govdeMetni || defaultGovdeMetni}
                    placeholder="Teklif Kabul Metni"
                    multiline
                  />
                </div>

                <div
                  style={{
                    width: "100%",
                    marginBottom: "36px",
                    display: "flex",
                    justifyContent: "flex-end",
                  }}
                >
                  <div
                    style={{
                      minWidth: "220px",
                      textAlign: "center",
                      lineHeight: 1.4,
                      fontSize: "11pt",
                    }}
                  >
                    <div>
                      <EditableField
                        name="baskanAdi"
                        value={yetkiliAdi}
                        placeholder="Yetkili Adı Soyadı"
                      />
                    </div>
                    <div>
                      <EditableField
                        name="baskanUnvan"
                        value={yetkiliUnvan}
                        placeholder="Yetkili Ünvanı"
                      />
                    </div>
                  </div>
                </div>
              </>
            )}

            <DocumentTable
              columns={columns}
              data={pageItems}
              startIndex={pages.slice(0, pageIdx).reduce(
                (acc, p) => acc + p.length,
                0,
              )}
              footer={isLastPage
                ? (
                  <tr style={{ pageBreakInside: "avoid" }}>
                    <td
                      colSpan={7}
                      style={{
                        border: `1px solid ${GLOBAL_THEME.colors.border}`,
                        padding: GLOBAL_THEME.table.cellPadding,
                        textAlign: "right",
                        fontWeight: "bold",
                      }}
                    >
                      Toplam Tutar
                    </td>
                    <td
                      style={{
                        border: `1px solid ${GLOBAL_THEME.colors.border}`,
                        padding: GLOBAL_THEME.table.cellPadding,
                        textAlign: "right",
                        fontWeight: "bold",
                      }}
                    >
                      {genelToplam}
                    </td>
                  </tr>
                )
                : undefined}
            />
          </DocumentLayout>
        );
      })}
    </>
  );
}
