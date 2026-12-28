export const PROCUREMENT_METHODS = {
  ACIK_IHALE: "Açık İhale Usulü",
  BELLI_ISTEKLILER: "Belli İstekliler Arasında İhale Usulü",
  PAZARLIK: "Pazarlık Usulü",
  DOGRUDAN_TEMIN: "Doğrudan Temin",
} as const;

export type ProcurementMethod =
  (typeof PROCUREMENT_METHODS)[keyof typeof PROCUREMENT_METHODS];