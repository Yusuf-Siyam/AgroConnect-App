import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { CATEGORY_IDS } from '../constants/categories';
import { PRODUCT_UNITS } from '../types/product';
import { createProductSchema } from '../validators/product';

import {
  DEMO_PRODUCT_COUNT,
  DEMO_PRODUCT_PREFIX,
  assertSeedSafety,
  buildCleanupCommand,
  buildDemoProducts,
  demoProductIds,
  parseSeedArgs,
} from './seedDemoProducts';

describe('seed:demo-products safety guard', () => {
  it('always refuses production, even with an emulator host and the override flag', () => {
    assert.throws(
      () =>
        assertSeedSafety({
          nodeEnv: 'production',
          firestoreEmulatorHost: '127.0.0.1:8080',
          allowNonEmulator: true,
        }),
      /NODE_ENV=production/,
    );
  });

  it('refuses a non-emulator Firestore without --allow-non-emulator and explains both options', () => {
    assert.throws(
      () =>
        assertSeedSafety({
          nodeEnv: 'development',
          allowNonEmulator: false,
        }),
      (error: unknown) =>
        error instanceof Error &&
        /FIRESTORE_EMULATOR_HOST/.test(error.message) &&
        /npm run emulators/.test(error.message) &&
        /--allow-non-emulator/.test(error.message),
    );
  });

  it('allows the emulator without the override flag', () => {
    assert.doesNotThrow(() =>
      assertSeedSafety({
        nodeEnv: 'test',
        firestoreEmulatorHost: '127.0.0.1:8080',
        allowNonEmulator: false,
      }),
    );
  });

  it('allows a non-emulator target only when --allow-non-emulator is explicitly passed', () => {
    assert.doesNotThrow(() =>
      assertSeedSafety({
        nodeEnv: 'development',
        allowNonEmulator: true,
      }),
    );
  });
});

describe('seed:demo-products argument parsing', () => {
  it('parses a UID seed and a cleanup invocation', () => {
    assert.deepEqual(parseSeedArgs(['--uid', 'farmer-1', '--cleanup']), {
      uid: 'farmer-1',
      email: undefined,
      cleanup: true,
      allowNonEmulator: false,
    });
    assert.equal(
      parseSeedArgs(['--uid', 'farmer-1', '--cleanup', '--allow-non-emulator']).allowNonEmulator,
      true,
    );
  });

  it('parses an email seed', () => {
    const parsed = parseSeedArgs(['--email', 'farmer@example.test']);
    assert.equal(parsed.email, 'farmer@example.test');
    assert.equal(parsed.uid, undefined);
    assert.equal(parsed.cleanup, false);
  });

  it('rejects a missing identifier, both identifiers, and missing values', () => {
    assert.throws(() => parseSeedArgs([]), /Usage:/);
    assert.throws(() => parseSeedArgs(['--uid', 'a', '--email', 'b']), /not both/);
    assert.throws(() => parseSeedArgs(['--uid']), /requires a value/);
    assert.throws(() => parseSeedArgs(['--unknown']), /Unknown argument/);
  });
});

describe('seed:demo-products dataset', () => {
  const uid = 'test-farmer-uid';
  const definitions = buildDemoProducts(uid);

  it('builds exactly eight schema-valid products with deterministic IDs', () => {
    assert.equal(definitions.length, DEMO_PRODUCT_COUNT);
    assert.deepEqual(
      definitions.map((definition) => definition.docId),
      demoProductIds(uid),
    );
    assert.deepEqual(demoProductIds(uid), [
      'demo_prod_test-farmer-uid_01',
      'demo_prod_test-farmer-uid_02',
      'demo_prod_test-farmer-uid_03',
      'demo_prod_test-farmer-uid_04',
      'demo_prod_test-farmer-uid_05',
      'demo_prod_test-farmer-uid_06',
      'demo_prod_test-farmer-uid_07',
      'demo_prod_test-farmer-uid_08',
    ]);

    for (const definition of definitions) {
      assert.doesNotThrow(() => createProductSchema.parse(definition.input));
    }
  });

  it('uses only valid categories, units, [DEMO] names, and empty images', () => {
    for (const { input } of definitions) {
      assert.ok(CATEGORY_IDS.includes(input.category));
      assert.ok(PRODUCT_UNITS.includes(input.unit));
      assert.ok(input.name.en.startsWith(DEMO_PRODUCT_PREFIX));
      assert.ok(input.name.bn.startsWith(DEMO_PRODUCT_PREFIX));
      assert.ok(input.description.en.startsWith(DEMO_PRODUCT_PREFIX));
      assert.ok(input.description.bn.startsWith(DEMO_PRODUCT_PREFIX));
      assert.deepEqual(input.images, []);
    }
  });

  it('creates six active products, one draft, and one out-of-stock product with zero stock', () => {
    const byStatus = definitions.reduce<Record<string, number>>((counts, definition) => {
      counts[definition.input.status] = (counts[definition.input.status] ?? 0) + 1;
      return counts;
    }, {});

    assert.deepEqual(byStatus, { active: 6, draft: 1, out_of_stock: 1 });
    assert.equal(
      definitions.filter(
        (definition) =>
          definition.input.status === 'active' && definition.input.stock > 0,
      ).length,
      6,
    );

    const outOfStock = definitions.find(
      (definition) => definition.input.status === 'out_of_stock',
    );
    assert.ok(outOfStock);
    assert.equal(outOfStock.input.stock, 0);
  });

  it('produces the documented cleanup command for the same scope', () => {
    assert.equal(
      buildCleanupCommand('farmer-1', false),
      'npm run seed:demo-products -- --uid farmer-1 --cleanup',
    );
    assert.equal(
      buildCleanupCommand('farmer-1', true),
      'npm run seed:demo-products -- --uid farmer-1 --cleanup --allow-non-emulator',
    );
  });
});
