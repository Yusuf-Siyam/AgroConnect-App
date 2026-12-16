import { readFile } from 'node:fs/promises';

import { deleteApp, getApps } from 'firebase-admin/app';
import { FieldValue } from 'firebase-admin/firestore';

import { getFirebaseAdmin } from '../config/firebase';
import {
  parsePriceHistoryCsv,
  priceHistoryDocId,
} from '../utils/priceHistoryCsv';

const BATCH_SIZE = 500;

/**
 * Imports real observed prices for the price-prediction gate. The CSV header is
 * `crop,district,date,unit,price`; bad rows are reported with their line number
 * and skipped. No sample records are bundled with the application.
 */
async function main(): Promise<void> {
  const filePath = process.argv[2];
  if (!filePath) {
    throw new Error('Usage: npm run import:prices -- path/to/observed-prices.csv');
  }

  const { records, badRows } = parsePriceHistoryCsv(await readFile(filePath, 'utf8'));
  if (badRows.length > 0) {
    console.log(`Skipped ${badRows.length} invalid row(s):`);
    for (const row of badRows) console.log(`  row ${row.row}: ${row.reason}`);
  }
  if (records.length === 0) throw new Error('No valid price rows to import');

  const { firestore } = getFirebaseAdmin();
  for (let index = 0; index < records.length; index += BATCH_SIZE) {
    const batch = firestore.batch();
    for (const record of records.slice(index, index + BATCH_SIZE)) {
      const reference = firestore.collection('priceHistory').doc(priceHistoryDocId(record));
      batch.set(
        reference,
        {
          ...record,
          id: reference.id,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true },
      );
    }
    await batch.commit();
  }

  console.log(`Imported or refreshed ${records.length} observed price record(s).`);
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    for (const app of getApps()) await deleteApp(app);
  });
