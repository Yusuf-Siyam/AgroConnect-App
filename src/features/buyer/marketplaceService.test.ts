import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { env } from '@/config/env';
import { api } from '@/services/api';

import {
  getMarketplaceProduct,
  listMarketplaceProducts,
} from './marketplaceService';

const legacyProduct = {
  id: 'legacy-seeds',
  sellerId: 'farmer-1',
  name: { bn: 'বীজ', en: 'Seeds' },
  category: 'seeds',
  description: { bn: 'পুরোনো বীজ', en: 'Legacy seeds' },
  price: 80,
  unit: 'kg',
  stock: 5,
  lowStockThreshold: 5,
  minOrderQty: 1,
  harvestDate: '',
  harvestInfo: { district: '', variety: '' },
  images: [],
  status: 'active',
  ratingSummary: { average: 0, count: 0 },
  deleted: false,
  createdAt: '1970-01-01T00:00:00.000Z',
  updatedAt: '1970-01-01T00:00:00.000Z',
};

const newFarmerReputation = {
  farmerId: 'farmer-1',
  score: null,
  isNew: true,
  reviewCount: 0,
  deliveredCount: 0,
  cancelledCount: 0,
  rejectedCount: 0,
  breakdown: {
    rating: { weight: 0.5, componentScore: 0, averageRating: 0 },
    delivered: { weight: 0.3, componentScore: 0, deliveredCount: 0, decisionCount: 0 },
    cancelReject: {
      weight: 0.2,
      componentScore: 0,
      cancelledCount: 0,
      rejectedCount: 0,
      decisionCount: 0,
    },
  },
  createdAt: '1970-01-01T00:00:00.000Z',
  updatedAt: '1970-01-01T00:00:00.000Z',
};

const original = { get: api.get, post: api.post };
const originalApiConfigured = env.isApiConfigured;

afterEach(() => {
  api.get = original.get;
  api.post = original.post;
  (env as { isApiConfigured: boolean }).isApiConfigured = originalApiConfigured;
});

describe('buyer marketplaceService', () => {
  it('parses a seeds product with empty images and no reputation in the list', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.get = (async (url: string, config?: { params?: unknown }) => {
      assert.equal(url, '/api/marketplace/products');
      assert.deepEqual(config?.params, {
        sort: 'newest',
        limit: 10,
        offset: 0,
        category: 'seeds',
        inStock: true,
      });
      return {
        data: {
          items: [legacyProduct],
          total: 1,
          limit: 10,
          offset: 0,
        },
      };
    }) as typeof api.get;

    const result = await listMarketplaceProducts({
      category: 'seeds',
      inStock: true,
      sort: 'newest',
      limit: 10,
      offset: 0,
    });

    assert.equal(result.total, 1);
    const item = result.items[0]!;
    assert.equal(item.category, 'seeds');
    assert.deepEqual(item.images, []);
    assert.equal(item.minOrderQty, 1);
    assert.equal(item.harvestDate, '');
    assert.deepEqual(item.harvestInfo, { district: '', variety: '' });
    assert.equal(item.reputation, undefined);
  });

  it('parses a seeds detail response with a new farmer null reputation', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.get = (async (url: string) => {
      assert.equal(url, '/api/marketplace/products/legacy-seeds');
      return {
        data: {
          ...legacyProduct,
          reputation: newFarmerReputation,
        },
      };
    }) as typeof api.get;

    const product = await getMarketplaceProduct('legacy-seeds');

    assert.equal(product.category, 'seeds');
    assert.deepEqual(product.images, []);
    assert.equal(product.reputation?.isNew, true);
    assert.equal(product.reputation?.score, null);
    assert.equal(product.reputation?.farmerId, 'farmer-1');
  });
});
