import type { ProcessMapping } from '../../resolver/types';

export const dataMapping: ProcessMapping = {
  isinAdi: { tablo: "DATA_TeminDosyasi", sutun: "konu", aciklama: "İşin Adı" },
  dosyaKonusu: {
    tablo: "DATA_TeminDosyasi",
    sutun: "konu",
    aciklama: "Dosya Konusu",
  },
  sozlesmeTarihi: {
    tablo: "DATA_TeminDosyasi",
    sutun: "sozlesme_tarihi",
    aciklama: "Sözleşme Tarihi",
  },
  sozlesmeBedeli: {
    varsayilan: "",
    aciklama: "Sözleşme Bedeli (kazanan tekliften hesaplanır)",
  },
  geciciKabulItibarTarihi: { aciklama: 'Şablon alanı (geciciKabulItibarTarihi)' },
  geciciKabulTarihi: { aciklama: 'Şablon alanı (geciciKabulTarihi)' },
  gorevliler: { aciklama: 'Şablon alanı (gorevliler)' },
  isinBitirildigiTarih: { aciklama: 'Şablon alanı (isinBitirildigiTarih)' },
  isinSuresiGun: { aciklama: 'Şablon alanı (isinSuresiGun)' },
  kesinKabulUygunlukDurumu: { aciklama: 'Şablon alanı (kesinKabulUygunlukDurumu)' },
  kesinKabulZamaniTarihi: { aciklama: 'Şablon alanı (kesinKabulZamaniTarihi)' },
  komisyonTeskilTalebi: { aciklama: 'Şablon alanı (komisyonTeskilTalebi)' },
  muayeneTarihi: { aciklama: 'Şablon alanı (muayeneTarihi)' },
  sozlesmeyeGoreBitimTarihi: { aciklama: 'Şablon alanı (sozlesmeyeGoreBitimTarihi)' },
  sureUzatimiDahilBitisTarihi: { aciklama: 'Şablon alanı (sureUzatimiDahilBitisTarihi)' },
  teminatSuresi: { aciklama: 'Şablon alanı (teminatSuresi)' },
  varsaGeciciKabuldenOncekiSureUzatimi: { aciklama: 'Şablon alanı (varsaGeciciKabuldenOncekiSureUzatimi)' },
  varsaGeciciKabuldenSonrakiSureUzatimi: { aciklama: 'Şablon alanı (varsaGeciciKabuldenSonrakiSureUzatimi)' },
  yukleniciFirma: { aciklama: 'Şablon alanı (yukleniciFirma)' },
  muayeneKomisyonu: { aciklama: 'Muayene ve Kabul Komisyonu' },
  genelToplam: { aciklama: 'Genel Toplam / Sözleşme Bedeli' },
  tutar: { aciklama: 'Toplam Tutar' },
  kazananFirmaUnvan: { aciklama: 'Kazanan / Yüklenici Firma Unvanı' },
  teslimTarihi: { aciklama: 'Teslim Tarihi' },
  kabulTarihi: { aciklama: 'Kabul Tarihi' },
  tutanakTarihi: { aciklama: 'Tutanak Tarihi' },
  harcamaYetkilisiAdi: { aciklama: 'Harcama Yetkilisi Adı' },
  harcamaYetkilisiUnvan: { aciklama: 'Harcama Yetkilisi Unvanı' },
  harcamaBirimi: { aciklama: 'Harcama Birimi' },
  konu: { tablo: 'DATA_TeminDosyasi', sutun: 'konu', aciklama: 'Konu' },
  kurumumuz: { tablo: 'TANIM_Kurum', sutun: 'kurum_adi', aciklama: 'Kurum Adı' },
};

export const Kik050YapimKesinKabulTeklifMapping = dataMapping;
