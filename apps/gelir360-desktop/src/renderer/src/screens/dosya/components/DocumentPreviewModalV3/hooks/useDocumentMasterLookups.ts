import { useEffect, useState } from "react";
import { loadDosyaLists } from "./helpers/sourceResolvers";
import { Personel } from "../types";

export interface DocumentMasterLookups {
  personelListesi: Personel[];
  firmaListesi: any[];
  birimListesi: any[];
}

const EMPTY_LOOKUPS: DocumentMasterLookups = {
  personelListesi: [],
  firmaListesi: [],
  birimListesi: [],
};

/**
 * Düzenleme/seçim (dropdown) için gereken master verilerini (personel, firma, birim)
 * belge verisinden bağımsız olarak ayrı sorgu ile çeker.
 * Belge şablonuna giden JSON (data) içine asla karıştırılmaz.
 */
export function useDocumentMasterLookups(
  enabled: boolean,
  dosyaId?: number | null,
): DocumentMasterLookups {
  const [lookups, setLookups] = useState<DocumentMasterLookups>(EMPTY_LOOKUPS);

  useEffect(() => {
    if (!enabled || !dosyaId) return;
    let cancelled = false;

    void loadDosyaLists(dosyaId)
      .then((res) => {
        if (cancelled) return;
        setLookups({
          personelListesi: (res.personel || []) as Personel[],
          firmaListesi: res.firma || [],
          birimListesi: res.birim || [],
        });
      })
      .catch(() => {
        // sessiz fallback
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, dosyaId]);

  return lookups;
}
