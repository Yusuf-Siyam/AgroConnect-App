import { createHash } from 'node:crypto';

import { priceHistoryImportSchema, type PriceHistoryImportRecord } from '../validators/market';

const EXPECTED_HEADER = ['crop', 'district', 'date', 'unit', 'price'];

export type PriceHistoryBadRow = { row: number; reason: string };

export type PriceHistoryCsvResult = {
  records: PriceHistoryImportRecord[];
  badRows: PriceHistoryBadRow[];
};

/** Small RFC-4180-style line parser: handles quoted commas and escaped quotes. */
export function parseCsvLine(line: string): string[] {
  const values: string[] = [];
  let current = '';
  let quoted = false;
  let openedQuote = false;

  for (let index = 0; index < line.length; index += 1) {
    const character = line[index]!;
    if (quoted) {
      if (character === '"') {
        if (line[index + 1] === '"') {
          current += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        current += character;
      }
      continue;
    }
    if (character === '"' && current.trim() === '') {
      quoted = true;
      openedQuote = true;
      continue;
    }
    if (character === ',') {
      values.push(current.trim());
      current = '';
      openedQuote = false;
      continue;
    }
    current += character;
  }

  if (quoted) throw new Error('unterminated quoted field');
  if (openedQuote) values.push(current.trim());
  else if (current.length > 0 || values.length > 0) values.push(current.trim());
  return values;
}

function normalized(value: string): string {
  return value.trim().toLocaleLowerCase();
}

/**
 * Stable id per observation. Rerunning an import updates the same document
 * instead of creating duplicates and never deletes unrelated history.
 */
export function priceHistoryDocId(record: PriceHistoryImportRecord): string {
  const key = [
    normalized(record.crop),
    normalized(record.district),
    record.date,
    normalized(record.unit),
  ].join('|');
  return `obs-${createHash('sha256').update(key).digest('hex').slice(0, 32)}`;
}

/**
 * Parses `crop,district,date,unit,price` rows. Invalid rows are reported with a
 * 1-based line number and skipped; valid rows are validated with the same Zod
 * schema used by the JSON importer.
 */
export function parsePriceHistoryCsv(csv: string): PriceHistoryCsvResult {
  const lines = csv
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line, index) => ({ line, row: index + 1 }))
    .filter(({ line }) => line.trim().length > 0);

  if (lines.length === 0) throw new Error('CSV file is empty');

  const header = parseCsvLine(lines[0]!.line).map(normalized);
  if (header.length !== EXPECTED_HEADER.length ||
      EXPECTED_HEADER.some((column, index) => header[index] !== column)) {
    throw new Error(`Expected header: ${EXPECTED_HEADER.join(',')}`);
  }

  const records: PriceHistoryImportRecord[] = [];
  const badRows: PriceHistoryBadRow[] = [];

  for (const { line, row } of lines.slice(1)) {
    try {
      const values = parseCsvLine(line);
      if (values.length !== EXPECTED_HEADER.length) {
        throw new Error(`expected ${EXPECTED_HEADER.length} columns, received ${values.length}`);
      }
      const [crop, district, date, unit, priceText] = values as [string, string, string, string, string];
      const price = Number(priceText);
      const parsed = priceHistoryImportSchema.safeParse([
        {
          crop,
          district,
          date,
          unit,
          price,
          source: 'CSV import',
        },
      ]);
      if (!parsed.success) {
        throw new Error(parsed.error.issues.map((issue) => issue.message).join('; ') || 'invalid row');
      }
      records.push(parsed.data[0]!);
    } catch (error) {
      badRows.push({ row, reason: error instanceof Error ? error.message : 'invalid row' });
    }
  }

  return { records, badRows };
}
