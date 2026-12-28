import React from "react";
import {
  checkTenPercentLimit,
  getMd22dLimit,
  Money,
  type ProcurementCategory,
  type AuthorityType,
} from "@temin360/direct-procurement-core";
import { DocumentLayout } from "../../document/DocumentLayout";
import { EditableField } from "../../document/EditableField";
import {
  DateEditableField,
  PersonelInlineSelect,
} from "../../document/ApprovalSignature";
import type { OdenekVeLimitDurumuType } from "./OdenekVeLimitDurumu.schema";

interface OdenekVeLimitDurumuProps {
  data?: Partial<OdenekVeLimitDurumuType> & Record<string, any>;
  pageSize?: "A4" | "A3";
  orientation?: "portrait" | "landscape";
}

function parseNumeric(val: unknown): number | null {
  if (val === undefined || val === null || val === "") return null;
  if (typeof val === "number") return Number.isFinite(val) ? val : null;
  const raw = String(val)
    .replace(/TL/gi, "")
    .replace(/₺/g, "")
    .replace(/\s+/g, "")
    .trim();
  if (!raw) return null;
  // Turkish format: 1.234.567,89 -> 1234567.89
  if (raw.includes(",")) {
    const normalized = raw.replace(/\./g, "").replace(",", ".");
    const num = Number(normalized);
    return Number.isFinite(num) ? num : null;
  }
  const num = Number(raw);
  return Number.isFinite(num) ? num : null;
}

function formatTL(val: number | null): string {
  if (val === null || !Number.isFinite(val)) return "";
  return (
    new Intl.NumberFormat("tr-TR", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(val) + " TL"
  );
}

function formatPercent(val: number): string {
  return (
    "%" +
    new Intl.NumberFormat("tr-TR", {
      minimumFractionDigits: val % 1 === 0 ? 0 : 1,
      maximumFractionDigits: 1,
    }).format(val)
  );
}

function toIsoDate(raw: unknown): string {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.slice(0, 10);
    const trMatch = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(trimmed);
    if (trMatch) return `${trMatch[3]}-${trMatch[2]}-${trMatch[1]}`;
  }
  return new Date().toISOString().slice(0, 10);
}

function detectKategori(rawTur: unknown): {
  kategori: ProcurementCategory;
  etiket: string;
} {
  const s = String(rawTur || "").toLocaleLowerCase("tr-TR");
  if (s.includes("yapım") || s.includes("yapim")) {
    return { kategori: "yapim", etiket: "Yapım işleri" };
  }
  if (s.includes("mal") && !s.includes("hizmet")) {
    return { kategori: "mal", etiket: "Mal alımları" };
  }
  return { kategori: "hizmet", etiket: "Hizmet alımları" };
}

function moneyToNumber(m: Money): number {
  return Number(m.kurus) / 100;
}

const cellStyle: React.CSSProperties = {
  border: "1px solid #000",
  padding: "6px 10px",
  verticalAlign: "middle",
  fontSize: "10.5pt",
};

const labelCellStyle: React.CSSProperties = {
  ...cellStyle,
  fontWeight: "bold",
  width: "56%",
  textAlign: "left",
};

const valueCellStyle: React.CSSProperties = {
  ...cellStyle,
  width: "44%",
  textAlign: "right",
};

const sectionHeadingStyle: React.CSSProperties = {
  fontWeight: "bold",
  fontSize: "10.5pt",
  marginTop: "16px",
  marginBottom: "6px",
};

export function OdenekVeLimitDurumu({
  data = {},
  pageSize = "A4",
  orientation = "portrait",
}: OdenekVeLimitDurumuProps) {
  const isAdi = String(data.isAdi || data.dosyaKonusu || "İhtiyaç Alımı");
  const butceYili =
    data.butceYili !== undefined && data.butceYili !== null && data.butceYili !== ""
      ? String(data.butceYili)
      : String(new Date().getFullYear());

  const rawTertip =
    data.odenekTertibi !== undefined && String(data.odenekTertibi).trim() !== ""
      ? data.odenekTertibi
      : data.butceTertibi;
  const butceTertibi = Array.isArray(rawTertip)
    ? rawTertip.filter(Boolean).join(", ")
    : rawTertip
    ? String(rawTertip)
    : "";

  const kdvOrani = parseNumeric(data.kdvOrani) ?? 20;
  const kullanilabilirOdenekNum = parseNumeric(
    data.kullanilabilirOdenek ?? data.odenekTutari,
  );
  const ymHaricNum = parseNumeric(
    data.yaklasikMaliyetKdvHaric ?? data.yaklasikMaliyet,
  );
  const ymDahilNum =
    parseNumeric(data.yaklasikMaliyetKdvDahil) ??
    (ymHaricNum !== null ? ymHaricNum * (1 + kdvOrani / 100) : null);

  const odenekYeterliHesap =
    kullanilabilirOdenekNum !== null && ymDahilNum !== null
      ? kullanilabilirOdenekNum >= ymDahilNum
      : null;
  const odenekYeterliText =
    data.odenekYeterliMi ||
    (odenekYeterliHesap === null ? "" : odenekYeterliHesap ? "Evet" : "Hayır");

  // 22/d parasal limit
  const isoDate = toIsoDate(data.tarih || data.dosyaTarihi);
  const idareTipi: AuthorityType =
    data.idareTipi === "buyuksehir" ? "buyuksehir" : "diger";
  let computedMd22dLimit: number | null = null;
  try {
    computedMd22dLimit = moneyToNumber(getMd22dLimit(isoDate, idareTipi));
  } catch {
    computedMd22dLimit = null;
  }
  const md22dLimitNum = parseNumeric(data.md22dLimit) ?? computedMd22dLimit;
  const limitIcindeHesap =
    md22dLimitNum !== null && ymHaricNum !== null
      ? ymHaricNum <= md22dLimitNum
      : null;
  const limitIcindeText =
    data.limitIcindeMi ||
    (limitIcindeHesap === null ? "" : limitIcindeHesap ? "Evet" : "Hayır");

  // %10 yıllık takip (4734 Md. 62/ı)
  const { kategori, etiket: kategoriEtiketi } = detectKategori(
    data.alimTuru || data.tur,
  );
  const yillikOdenekNum = parseNumeric(data.yillikOdenek);
  const oncekiHarcamaNum = parseNumeric(data.oncekiHarcamaToplami) ?? 0;
  const oncekiDosyaSayisi =
    data.oncekiDosyaSayisi !== undefined &&
    data.oncekiDosyaSayisi !== null &&
    String(data.oncekiDosyaSayisi).trim() !== ""
      ? String(data.oncekiDosyaSayisi)
      : "";

  let yuzde10Sonuc: ReturnType<typeof checkTenPercentLimit> | null = null;
  if (
    yillikOdenekNum !== null &&
    yillikOdenekNum >= 0 &&
    oncekiHarcamaNum >= 0 &&
    (ymHaricNum ?? 0) >= 0
  ) {
    try {
      yuzde10Sonuc = checkTenPercentLimit({
        kategori,
        odenek: Money.fromTL(yillikOdenekNum.toFixed(2)),
        mevcutHarcama: Money.fromTL(oncekiHarcamaNum.toFixed(2)),
        yeniAlim: Money.fromTL((ymHaricNum ?? 0).toFixed(2)),
      });
    } catch {
      yuzde10Sonuc = null;
    }
  }

  const azamiHarcamaNum =
    parseNumeric(data.azamiHarcama) ??
    (yuzde10Sonuc ? moneyToNumber(yuzde10Sonuc.azamiTutar) : null);
  const alimSonrasiToplamNum = yuzde10Sonuc
    ? moneyToNumber(yuzde10Sonuc.yeniToplam)
    : oncekiHarcamaNum + (ymHaricNum ?? 0);
  const alimSonrasiKalanNum = yuzde10Sonuc
    ? moneyToNumber(yuzde10Sonuc.kalanKapasite)
    : azamiHarcamaNum !== null
    ? Math.max(0, azamiHarcamaNum - alimSonrasiToplamNum)
    : null;
  const oranYuzde =
    yuzde10Sonuc && yuzde10Sonuc.oranBasisPuan !== null
      ? Number(yuzde10Sonuc.oranBasisPuan) / 100
      : yillikOdenekNum && yillikOdenekNum > 0
      ? (alimSonrasiToplamNum / yillikOdenekNum) * 100
      : null;

  const alimSonrasiToplamText =
    ymHaricNum !== null || oncekiHarcamaNum > 0
      ? oranYuzde !== null
        ? `${formatTL(alimSonrasiToplamNum)} (${formatPercent(oranYuzde)} / %10)`
        : formatTL(alimSonrasiToplamNum)
      : "";

  const sinirAsildi = yuzde10Sonuc ? !yuzde10Sonuc.sinirAsilmadi : false;
  const odenekYetersiz = odenekYeterliHesap === false;
  const limitAsildi = limitIcindeHesap === false;

  const defaultSonucMetni = sinirAsildi
    ? "4734 sayılı Kanun'un 62/ı maddesi uyarınca yıllık %10 sınırı aşılmakta olup alımın gerçekleştirilebilmesi için Kamu İhale Kurulu uygun görüşü alınması gerekmektedir."
    : odenekYetersiz || limitAsildi
    ? "Yapılan kontrol sonucunda ödenek veya 22/d parasal limit şartının sağlanmadığı görülmüştür. İşleme devam edilmeden önce gerekli düzeltmenin yapılmasını arz ederim."
    : "Ödenek yeterli olup alım, 22/d parasal limiti ve yıllık %10 sınırı içindedir. İhtiyacın doğrudan temin yöntemiyle karşılanmasını olurlarınıza arz ederim.";

  const muhasebeBirimAdi = String(
    data.muhasebeBirimAdi || data.muhasebeBirimi || "",
  ).trim();

  const layoutData = muhasebeBirimAdi
    ? {
      ...(data as any),
      antetEkSatir: data.antetEkSatir || muhasebeBirimAdi,
      harcamaBirimi: muhasebeBirimAdi,
    }
    : (data as any);

  return (
    <DocumentLayout
      data={layoutData}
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
          lineHeight: 1.45,
        }}
      >
        {/* Konu & Tarih */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            marginTop: "14px",
            marginBottom: "18px",
          }}
        >
          <div>
            <strong>Konu:</strong>{" "}
            <EditableField
              name="konu"
              value={data.konu || "Ödenek ve Limit Durumu"}
              placeholder="Ödenek ve Limit Durumu"
            />
          </div>
          {(data.tarih || data.dosyaTarihi) && (
            <div>
              <strong>Tarih:</strong>{" "}
              <DateEditableField
                name="tarih"
                value={data.tarih || data.dosyaTarihi}
                placeholder="GG.AA.YYYY"
              />
            </div>
          )}
        </div>

        {/* Başlık */}
        <div
          style={{
            textAlign: "center",
            fontWeight: "bold",
            fontSize: "12pt",
            marginBottom: "16px",
            letterSpacing: "0.02em",
          }}
        >
          HARCAMA YETKİLİSİ MAKAMINA
        </div>

        {/* Giriş Metni */}
        <p style={{ textAlign: "justify", margin: "0 0 14px 0" }}>
          <EditableField
            name="isAdi"
            value={isAdi}
            placeholder="İşin Adı"
            style={{ fontWeight: "normal" }}
          />{" "}
          işine ait ihtiyacın 4734 sayılı Kanun&apos;un 22/d maddesine göre
          karşılanabilmesi amacıyla yapılan bütçe sorgusunun sonucu ve yıllık
          limit durumu aşağıda özetlenmiştir.
        </p>

        {/* 1. Bütçe Durumu */}
        <div style={sectionHeadingStyle}>Bütçe durumu</div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <tbody>
            <tr>
              <td style={labelCellStyle}>Bütçe tertibi</td>
              <td style={valueCellStyle}>
                <EditableField
                  name="odenekTertibi"
                  value={butceTertibi}
                  placeholder="(bütçe cevabından)"
                />
              </td>
            </tr>
            <tr>
              <td style={labelCellStyle}>Kullanılabilir ödenek (KDV dahil)</td>
              <td style={valueCellStyle}>
                <EditableField
                  name="kullanilabilirOdenek"
                  value={
                    kullanilabilirOdenekNum !== null
                      ? formatTL(kullanilabilirOdenekNum)
                      : ""
                  }
                  placeholder="0,00 TL"
                />
              </td>
            </tr>
            <tr>
              <td style={labelCellStyle}>Yaklaşık maliyet (KDV hariç)</td>
              <td style={valueCellStyle}>
                <EditableField
                  name="yaklasikMaliyetKdvHaric"
                  value={ymHaricNum !== null ? formatTL(ymHaricNum) : ""}
                  placeholder="0,00 TL"
                />
              </td>
            </tr>
            <tr>
              <td style={labelCellStyle}>Yaklaşık maliyet (KDV dahil)</td>
              <td style={valueCellStyle}>
                <EditableField
                  name="yaklasikMaliyetKdvDahil"
                  value={ymDahilNum !== null ? formatTL(ymDahilNum) : ""}
                  placeholder="0,00 TL"
                />
              </td>
            </tr>
            <tr>
              <td style={labelCellStyle}>Ödenek yeterli mi?</td>
              <td
                style={{
                  ...valueCellStyle,
                  fontWeight: odenekYeterliText === "Hayır" ? "bold" : "normal",
                  color: odenekYeterliText === "Hayır" ? "#b91c1c" : "#000",
                }}
              >
                <EditableField
                  name="odenekYeterliMi"
                  value={odenekYeterliText}
                  placeholder="Evet / Hayır"
                />
              </td>
            </tr>
          </tbody>
        </table>

        {/* 2. 22/d Parasal Limiti */}
        <div style={sectionHeadingStyle}>22/d parasal limiti (bu alım)</div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <tbody>
            <tr>
              <td style={labelCellStyle}>Geçerli limit (KDV hariç)</td>
              <td style={valueCellStyle}>
                <EditableField
                  name="md22dLimit"
                  value={md22dLimitNum !== null ? formatTL(md22dLimitNum) : ""}
                  placeholder="0,00 TL"
                />
              </td>
            </tr>
            <tr>
              <td style={labelCellStyle}>Limit içinde mi?</td>
              <td
                style={{
                  ...valueCellStyle,
                  fontWeight: limitIcindeText === "Hayır" ? "bold" : "normal",
                  color: limitIcindeText === "Hayır" ? "#b91c1c" : "#000",
                }}
              >
                <EditableField
                  name="limitIcindeMi"
                  value={limitIcindeText}
                  placeholder="Evet / Hayır"
                />
              </td>
            </tr>
          </tbody>
        </table>

        {/* 3. Yıllık %10 Takibi */}
        <div style={sectionHeadingStyle}>
          {butceYili} yılı %10 takibi: {kategoriEtiketi} (KDV hariç)
        </div>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <tbody>
            <tr>
              <td style={labelCellStyle}>%10 hesabına esas yıllık ödenek</td>
              <td style={valueCellStyle}>
                <EditableField
                  name="yillikOdenek"
                  value={
                    yillikOdenekNum !== null ? formatTL(yillikOdenekNum) : ""
                  }
                  placeholder="0,00 TL"
                />
              </td>
            </tr>
            <tr>
              <td style={labelCellStyle}>Azami harcama (%10)</td>
              <td style={valueCellStyle}>
                <EditableField
                  name="azamiHarcama"
                  value={
                    azamiHarcamaNum !== null ? formatTL(azamiHarcamaNum) : ""
                  }
                  placeholder="0,00 TL"
                />
              </td>
            </tr>
            <tr>
              <td style={labelCellStyle}>
                Önceki 22/d ve 21/f harcamaları
                {oncekiDosyaSayisi ? ` (${oncekiDosyaSayisi} dosya)` : ""}
              </td>
              <td style={valueCellStyle}>
                <EditableField
                  name="oncekiHarcamaToplami"
                  value={
                    data.oncekiHarcamaToplami !== undefined &&
                    data.oncekiHarcamaToplami !== ""
                      ? formatTL(oncekiHarcamaNum)
                      : ""
                  }
                  placeholder="0,00 TL"
                />
              </td>
            </tr>
            <tr>
              <td style={labelCellStyle}>Bu alım</td>
              <td style={valueCellStyle}>
                {ymHaricNum !== null ? formatTL(ymHaricNum) : ""}
              </td>
            </tr>
            <tr>
              <td style={labelCellStyle}>Alım sonrası toplam</td>
              <td
                style={{
                  ...valueCellStyle,
                  fontWeight: sinirAsildi ? "bold" : "normal",
                  color: sinirAsildi ? "#b91c1c" : "#000",
                }}
              >
                {alimSonrasiToplamText}
              </td>
            </tr>
            <tr>
              <td style={labelCellStyle}>Alım sonrası kalan</td>
              <td
                style={{
                  ...valueCellStyle,
                  fontWeight: sinirAsildi ? "bold" : "normal",
                  color: sinirAsildi ? "#b91c1c" : "#000",
                }}
              >
                {alimSonrasiKalanNum !== null
                  ? formatTL(alimSonrasiKalanNum)
                  : ""}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Sonuç / Arz Paragrafı */}
        <p
          style={{
            textAlign: "justify",
            marginTop: "18px",
            marginBottom: "0",
            color: sinirAsildi ? "#991b1b" : "#000",
          }}
        >
          <EditableField
            name="sonucAciklamasi"
            value={data.sonucAciklamasi || defaultSonucMetni}
            placeholder={defaultSonucMetni}
            multiline
          />
        </p>

        {/* Muhasebe Yetkilisi İmzası (her zaman görünür) */}
        <div
          style={{
            display: "flex",
            justifyContent: "flex-end",
            marginTop: "44px",
            marginRight: "28px",
          }}
        >
          <div style={{ textAlign: "center", minWidth: "200px" }}>
            <div style={{ fontWeight: "bold" }}>
              <PersonelInlineSelect
                nameField="muhasebeYetkilisiAdi"
                unvanField="muhasebeYetkilisiUnvan"
                value={
                  data.muhasebeYetkilisiAdi ||
                  data.muhasebeYetkilisi ||
                  ""
                }
                placeholder="Ad Soyad"
              />
            </div>
            <div style={{ fontSize: "10pt" }}>
              <EditableField
                name="muhasebeYetkilisiUnvan"
                value={
                  data.muhasebeYetkilisiUnvan ||
                  "Muhasebe Yetkilisi"
                }
                placeholder="Muhasebe Yetkilisi"
              />
            </div>
          </div>
        </div>

        {/* OLUR Bloğu / Harcama Yetkilisi (her zaman görünür) */}
        <div
          style={{
            textAlign: "center",
            marginTop: "32px",
            lineHeight: 1.5,
          }}
        >
          <div style={{ fontWeight: "bold", fontSize: "11pt" }}>OLUR</div>
          <div style={{ fontSize: "10pt" }}>
            <DateEditableField
              name="olurTarihi"
              value={data.olurTarihi || ""}
              placeholder="..../..../........"
            />
          </div>
          <div style={{ marginTop: "22px" }}>
            <div style={{ fontWeight: "bold" }}>
              <PersonelInlineSelect
                nameField="harcamaYetkilisiAdi"
                unvanField="harcamaYetkilisiUnvan"
                value={
                  data.harcamaYetkilisiAdi ||
                  data.onaylayanPersonelAdi ||
                  ""
                }
                placeholder="Ad Soyad"
              />
            </div>
            <div style={{ fontSize: "10pt" }}>
              <EditableField
                name="harcamaYetkilisiUnvan"
                value={
                  data.harcamaYetkilisiUnvan ||
                  data.onaylayanPersonelUnvan ||
                  "Harcama Yetkilisi"
                }
                placeholder="Harcama Yetkilisi"
              />
            </div>
          </div>
        </div>
      </div>
    </DocumentLayout>
  );
}
