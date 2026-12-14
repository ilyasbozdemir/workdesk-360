import type { CsvColumnDef, CsvExportOptions, CsvTableInput } from "./types";

const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;

function formatCellValue(
  raw: unknown,
  col: CsvColumnDef,
  options: CsvExportOptions,
): string {
  if (raw === null || raw === undefined) {
    return options.nullValue ?? "";
  }

  let str: string;
  if (raw instanceof Date) {
    str = Number.isNaN(raw.getTime()) ? "" : raw.toISOString();
  } else if (typeof raw === "number") {
    if (!Number.isFinite(raw)) {
      str = "";
    } else if (options.locale) {
      str = raw.toLocaleString(options.locale, { useGrouping: false });
    } else {
      str = String(raw);
    }
  } else if (typeof raw === "boolean") {
    str = raw ? "Evet" : "Hayır";
  } else if (typeof raw === "object") {
    str = JSON.stringify(raw);
  } else {
    str = String(raw);
  }

  if (
    options.preventFormulaInjection !== false &&
    FORMULA_PREFIX_REGEX.test(str)
  ) {
    str = `'${str}`;
  }

  return str;
}

function escapeCsvCell(
  value: string,
  delimiter: string,
): string {
  const needsQuotes =
    value.includes(delimiter) ||
    value.includes('"') ||
    value.includes("\n") ||
    value.includes("\r");

  if (!needsQuotes) return value;
  return `"${value.replace(/"/g, '""')}"`;
}

export class CsvSerializer {
  public serialize(
    input: CsvTableInput,
    options: CsvExportOptions = {},
  ): string {
    const delimiter = options.delimiter ?? ";";
    const lineEnding = options.lineEnding ?? "\r\n";
    const includeBom = options.includeBom ?? true;

    const selectedKeys = options.selectedColumnKeys;
    const activeColumns =
      selectedKeys && selectedKeys.length > 0
        ? selectedKeys
            .map((key) => input.columns.find((c) => c.key === key))
            .filter((c): c is CsvColumnDef => Boolean(c && c.include !== false))
        : input.columns.filter((c) => c.include !== false);

    const lines: string[] = [];
    lines.push(
      activeColumns
        .map((c) => escapeCsvCell(c.header, delimiter))
        .join(delimiter),
    );

    for (const row of input.rows) {
      const cells = activeColumns.map((col) => {
        const formatted = formatCellValue(row[col.key], col, options);
        return escapeCsvCell(formatted, delimiter);
      });
      lines.push(cells.join(delimiter));
    }

    const body = `${lines.join(lineEnding)}${lineEnding}`;
    return includeBom ? `\uFEFF${body}` : body;
  }
}
