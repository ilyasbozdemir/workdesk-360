export interface FormulaPrefetchedContext {
  dosyaRow?: Record<string, any> | null;
  kurumRow?: Record<string, any> | null;
  kurumRowLoaded?: boolean;
  kurumPrefetchCompleted?: boolean;
}

/**
 * Parses and resolves tokenized formula strings e.g. {{TANIM_Kurum.detsis_kodu}}
 *
 * `prefetched` satırları verilmişse aynı token kolonları için ikinci sorgu atılmaz;
 * satır/kolon yoksa eski sorgu fallback'i korunur.
 */
export async function resolveFormula(
  formul: string,
  activeDosyaId: number,
  queryExecutor: (sql: string, params: any[]) => Promise<any[]>,
  prefetched?: FormulaPrefetchedContext
): Promise<string> {
  const tokenRegex = /\{\{([^}]+)\}\}/g;
  let resolved = formul;

  const matches = [...formul.matchAll(tokenRegex)];

  for (const m of matches) {
    const fullToken = m[0];
    const path = m[1].trim();
    const parts = path.split('.');

    if (parts.length === 2) {
      let [table, column] = parts;

      // Column normalization in formulas
      if (table === 'TANIM_Kurum' && column === 'ust_idari_birim') {
        column = 'ust_kurum_adi';
      }
      if (table === 'DATA_TeminDosyasi') {
        if (column === 'temin_no_clean') {
          column = 'temin_no';
        } else if (column === 'olusturma_tarihi') {
          column = 'dosya_acilis_tarihi';
        } else if (column === 'onaylayan_personel_id') {
          column = 'onay_personel_id';
        } else if (column === 'kazanan_firma_id') {
          column = 'firma_id';
        }
      }

      try {
        const prefetchedRow =
          table === 'DATA_TeminDosyasi'
            ? prefetched?.dosyaRow
            : table === 'TANIM_Kurum'
            ? prefetched?.kurumRow
            : null;
        const hasPrefetchedColumn = Boolean(
          prefetchedRow &&
            Object.prototype.hasOwnProperty.call(prefetchedRow, column)
        );
        const kurumLoadedEmpty =
          table === 'TANIM_Kurum' &&
          Boolean(prefetched?.kurumRowLoaded) &&
          !prefetched?.kurumRow;

        let val: any = '';
        if (kurumLoadedEmpty) {
          val = '';
        } else if (hasPrefetchedColumn && prefetchedRow) {
          val = prefetchedRow[column] ?? '';
        } else {
          let query = `SELECT ${column} FROM ${table} LIMIT 1`;
          let params: any[] = [];

          if (table.toLowerCase().startsWith('data_')) {
            query = `SELECT ${column} FROM ${table} WHERE id = ? LIMIT 1`;
            params = [activeDosyaId];
          }

          const res = await queryExecutor(query, params);
          if (
            table === 'TANIM_Kurum' &&
            prefetched &&
            prefetched.kurumPrefetchCompleted &&
            !prefetched.kurumRow &&
            Array.isArray(res) &&
            res.length === 0
          ) {
            prefetched.kurumRow = null;
            prefetched.kurumRowLoaded = true;
          }
          val = res?.[0]?.[column] ?? '';
        }
        if (parts[1] === 'temin_no_clean' && typeof val === 'string') {
          val = val.replace(/[^0-9]/g, '') || val;
        }
        if (column === 'detsis_kodu' && (!val || String(val).trim() === '')) {
          val = '0000000000';
        }
        resolved = resolved.replace(fullToken, String(val));
      } catch (err) {
        resolved = resolved.replace(fullToken, '');
      }
    }
  }
  return resolved;
}
