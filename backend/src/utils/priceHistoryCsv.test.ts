import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseCsvLine, parsePriceHistoryCsv, priceHistoryDocId } from './priceHistoryCsv';

const header = 'crop,district,date,unit,price';

describe('priceHistoryCsv', () => {
  it('parses quoted fields and escaped quotes in a CSV line', () => {
    assert.deepEqual(parseCsvLine('Rice,"Dhaka, North",2026-12-01,kg,70'), [
      'Rice',
      'Dhaka, North',
      '2026-12-01',
      'kg',
      '70',
    ]);
    assert.deepEqual(parseCsvLine('"Fine ""Rice""",Dhaka,2026-12-01,kg,70'), [
      'Fine "Rice"',
      'Dhaka',
      '2026-12-01',
      'kg',
      '70',
    ]);
  });

  it('accepts valid rows and reports bad rows with 1-based line numbers', () => {
    const csv = [
      header,
      'Rice,Dhaka,2026-12-01,kg,70',
      'Wheat,Bogura,2026-12-02,mon,not-a-price',
      'Tomato,Dhaka,2026-12-03,kg,45',
      'Rice,Dhaka,2026-12-04,unknown,70',
      'Rice,"Dhaka, North",2026-12-05,kg,72',
    ].join('\n');

    const result = parsePriceHistoryCsv(csv);
    assert.equal(result.records.length, 3);
    assert.deepEqual(
      result.badRows.map((row) => row.row),
      [3, 5],
    );
    assert.match(result.badRows[0]!.reason, /price|number/i);
    assert.equal(result.records[0]?.source, 'CSV import');
    assert.equal(result.records[2]?.district, 'Dhaka, North');
  });

  it('rejects an unexpected header', () => {
    assert.throws(
      () => parsePriceHistoryCsv('crop,district,date,price,unit\nRice,Dhaka,2026-12-01,70,kg'),
      /Expected header/,
    );
  });

  it('creates deterministic ids for safe reruns without deleting unrelated history', () => {
    const record = parsePriceHistoryCsv(`${header}\nRice,Dhaka,2026-12-01,kg,70`).records[0]!;
    const rerun = parsePriceHistoryCsv(`${header}\nrice, dhaka ,2026-12-01,kg,72`).records[0]!;
    assert.equal(priceHistoryDocId(record), priceHistoryDocId(rerun));
    assert.match(priceHistoryDocId(record), /^obs-[0-9a-f]{32}$/);
  });
});
