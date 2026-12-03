import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { HttpError } from '../middleware/error';

import { assertImagesForActive, parseStoredProduct } from './product';

describe('product image requirement', () => {
  it('allows active product without image when PRODUCT_IMAGE_REQUIRED is off', () => {
    assert.doesNotThrow(() => assertImagesForActive('active', [], false));
  });

  it('rejects active product without image when PRODUCT_IMAGE_REQUIRED is on', () => {
    assert.throws(
      () => assertImagesForActive('active', [], true),
      (error: unknown) =>
        error instanceof HttpError &&
        error.statusCode === 400 &&
        error.code === 'PRODUCT_IMAGE_REQUIRED',
    );
  });

  it('allows draft product without image when PRODUCT_IMAGE_REQUIRED is on', () => {
    assert.doesNotThrow(() => assertImagesForActive('draft', [], true));
  });
});

describe('parseStoredProduct legacy tolerance', () => {
  it('fills safe defaults for older seeds products with partial harvest fields', () => {
    const parsed = parseStoredProduct({
      id: 'legacy-product',
      sellerId: 'legacy-farmer',
      name: { bn: 'বীজ', en: 'Seeds' },
      category: 'seeds',
      description: { bn: 'পুরোনো বীজ', en: 'Legacy seeds' },
      price: 80,
      unit: 'kg',
      stock: 5,
      status: 'active',
    });

    assert.equal(parsed.category, 'seeds');
    assert.equal(parsed.harvestDate, '');
    assert.deepEqual(parsed.harvestInfo, { district: '', variety: '' });
    assert.equal(parsed.minOrderQty, 1);
    assert.deepEqual(parsed.images, []);
    assert.equal(parsed.lowStockThreshold, 5);
    assert.deepEqual(parsed.ratingSummary, { average: 0, count: 0 });
    assert.equal(parsed.deleted, false);
    assert.equal(parsed.createdAt, new Date(0).toISOString());
    assert.equal(parsed.updatedAt, new Date(0).toISOString());
  });

  it('keeps partial harvestInfo values that are present', () => {
    const parsed = parseStoredProduct({
      id: 'legacy-product',
      sellerId: 'legacy-farmer',
      name: { bn: 'বীজ', en: 'Seeds' },
      category: 'seeds',
      description: { bn: 'বীজ', en: 'Seeds' },
      price: 80,
      unit: 'kg',
      stock: 5,
      status: 'active',
      harvestInfo: { district: 'Dhaka' },
      images: ['a', 'b', 'c', 'd', 'e', 'f'],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-02T00:00:00.000Z',
    });

    assert.deepEqual(parsed.harvestInfo, { district: 'Dhaka', variety: '' });
    assert.equal(parsed.images.length, 6);
    assert.equal(parsed.createdAt, '2026-01-01T00:00:00.000Z');
    assert.equal(parsed.updatedAt, '2026-01-02T00:00:00.000Z');
  });
});
