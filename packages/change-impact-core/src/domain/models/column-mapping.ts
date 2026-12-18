import type { Item, ItemChange, ItemField, FieldDelta } from './types';

export interface ColumnBinding {
  readonly table: 'DATA_TeminKalem';
  readonly column: string;
  readonly field: ItemField;
  /** Lower number = higher read priority in resolver (e.g. poz_tanimi overrides aciklama) */
  readonly readPriority: number;
}

/**
 * Verified physical SQLite column -> canonical ItemField bindings
 * (Stage 1.5 Uncertainty Review Madde 1 & Dependency Model Section 3).
 *
 * Out-of-scope columns (e.g. `barkod_id`, `poz_yili`, `poz_grubu_ref_id`, `yapi_sinifi`,
 * `hizmet_sinifi`, `sure`, `personel_sayisi`, `meslek_kodu`, `fiyat_donemi`, `tipi`)
 * intentionally do NOT map to an ItemField to avoid false positives.
 */
export const TEMIN_KALEM_COLUMN_BINDINGS: readonly ColumnBinding[] = [
  { table: 'DATA_TeminKalem', column: 'kalem_adi', field: 'kalem_adi', readPriority: 1 },
  { table: 'DATA_TeminKalem', column: 'poz_tanimi', field: 'aciklama', readPriority: 1 },
  { table: 'DATA_TeminKalem', column: 'aciklama', field: 'aciklama', readPriority: 2 },
  { table: 'DATA_TeminKalem', column: 'miktar', field: 'miktar', readPriority: 1 },
  { table: 'DATA_TeminKalem', column: 'olcu_birimi', field: 'birim', readPriority: 1 },
  { table: 'DATA_TeminKalem', column: 'birim', field: 'birim', readPriority: 2 },
  { table: 'DATA_TeminKalem', column: 'kdv_orani', field: 'kdv', readPriority: 1 },
  { table: 'DATA_TeminKalem', column: 'kdv', field: 'kdv', readPriority: 2 },
  { table: 'DATA_TeminKalem', column: 'tasinir_kodu', field: 'tasinir_kodu', readPriority: 1 },
  { table: 'DATA_TeminKalem', column: 'okas_kodu', field: 'okas', readPriority: 1 },
  { table: 'DATA_TeminKalem', column: 'okas', field: 'okas', readPriority: 2 },
  { table: 'DATA_TeminKalem', column: 'poz_no', field: 'poz_kodu', readPriority: 1 },
  { table: 'DATA_TeminKalem', column: 'poz_kodu', field: 'poz_kodu', readPriority: 2 },
  { table: 'DATA_TeminKalem', column: 'sira_no', field: 'sira', readPriority: 1 },
  { table: 'DATA_TeminKalem', column: 'sira', field: 'sira', readPriority: 2 },
  { table: 'DATA_TeminKalem', column: 'gorsel_url', field: 'gorsel', readPriority: 1 },
  { table: 'DATA_TeminKalem', column: 'gorseller', field: 'gorsel', readPriority: 2 },
  { table: 'DATA_TeminKalem', column: 'gorsel', field: 'gorsel', readPriority: 3 },
] as const;

const COLUMN_TO_FIELD_MAP: ReadonlyMap<string, ItemField> = new Map(
  TEMIN_KALEM_COLUMN_BINDINGS.map((b) => [b.column.toLowerCase(), b.field])
);

export function mapColumnToItemField(columnName: string): ItemField | null {
  const normalized = columnName.trim().toLowerCase();
  return COLUMN_TO_FIELD_MAP.get(normalized) ?? null;
}

/**
 * Computes canonical field deltas between two Item states.
 * If only `sira` changed, emits a `ReorderItemChange`; otherwise emits an `UpdateItemChange`.
 */
export function diffItemStates(before: Item, after: Partial<Item>): ItemChange | null {
  const compareFields: readonly ItemField[] = [
    'kalem_adi',
    'aciklama',
    'miktar',
    'birim',
    'kdv',
    'tasinir_kodu',
    'okas',
    'poz_kodu',
    'sira',
    'gorsel',
  ];

  const deltas: FieldDelta[] = [];
  for (const field of compareFields) {
    if (!(field in after)) continue;
    const prevVal = normalizeFieldValue(before[field]);
    const nextVal = normalizeFieldValue(after[field]);
    if (prevVal !== nextVal) {
      deltas.push({
        field,
        previousValue: before[field] ?? null,
        nextValue: after[field] ?? null,
      });
    }
  }

  if (deltas.length === 0) return null;

  if (deltas.length === 1 && deltas[0]?.field === 'sira') {
    return {
      kind: 'reorder',
      itemId: before.id,
      previousSira: before.sira ?? null,
      nextSira: Number(after.sira ?? 0),
    };
  }

  return {
    kind: 'update',
    itemId: before.id,
    fieldDeltas: deltas,
  };
}

function normalizeFieldValue(value: unknown): string {
  if (value === undefined || value === null || value === '') return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  return String(value).trim();
}
