import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { env } from '@/config/env';
import { api } from '@/services/api';

import type { ProductList } from './types';
import { isWishlistSaved, wishlistKeys } from './wishlistKeys';
import { addToWishlist, listWishlist, removeFromWishlist } from './wishlistService';

const product = {
  id: 'p1',
  sellerId: 'f1',
  name: { bn: 'আলু', en: 'Potato' },
  category: 'vegetables',
  description: { bn: 'তাজা', en: 'Fresh' },
  price: 50,
  unit: 'kg',
  stock: 10,
  lowStockThreshold: 2,
  minOrderQty: 1,
  harvestDate: '2026-01-01',
  harvestInfo: { district: 'Dhaka', variety: 'Local' },
  images: [],
  status: 'active',
  ratingSummary: { average: 0, count: 0 },
  deleted: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const original = { get: api.get, post: api.post, delete: api.delete };
const originalApiConfigured = env.isApiConfigured;

afterEach(() => {
  api.get = original.get;
  api.post = original.post;
  api.delete = original.delete;
  (env as { isApiConfigured: boolean }).isApiConfigured = originalApiConfigured;
});

describe('buyer wishlistService', () => {
  it('lists wishlist items from GET /api/wishlist', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.get = (async (url: string, config?: unknown) => {
      assert.equal(url, '/api/wishlist');
      assert.deepEqual(config, { params: { limit: 20, offset: 0 } });
      return { data: { items: [product], total: 1, limit: 20, offset: 0 } };
    }) as typeof api.get;
    const result = await listWishlist(20, 0);
    assert.equal(result.items[0]?.id, 'p1');
  });

  it('adds a wishlist item through POST /api/wishlist/items', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.post = (async (url: string, body: unknown) => {
      assert.equal(url, '/api/wishlist/items');
      assert.deepEqual(body, { productId: 'p1' });
      return { data: { items: [product], total: 1, limit: 20, offset: 0 } };
    }) as typeof api.post;
    await addToWishlist('p1');
  });

  it('removes a wishlist item through DELETE /api/wishlist/items/:productId', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.delete = (async (url: string) => {
      assert.equal(url, '/api/wishlist/items/p1');
      return { data: { items: [product], total: 1, limit: 20, offset: 0 } };
    }) as typeof api.delete;
    await removeFromWishlist('p1');
  });
});

describe('buyer wishlist cache helpers', () => {
  it('keeps summary and paginated queries distinct under a shared invalidation prefix', () => {
    assert.deepEqual(wishlistKeys.all, ['buyer', 'wishlist']);
    assert.deepEqual(wishlistKeys.summary, ['buyer', 'wishlist', 'summary']);
    assert.deepEqual(wishlistKeys.paginated, ['buyer', 'wishlist', 'paginated']);
    assert.notDeepEqual(wishlistKeys.summary, wishlistKeys.paginated);
    assert.deepEqual(wishlistKeys.summary.slice(0, 2), ['buyer', 'wishlist']);
    assert.deepEqual(wishlistKeys.paginated.slice(0, 2), ['buyer', 'wishlist']);
  });

  it('checks saved products without crashing on a mismatched infinite-query cache shape', () => {
    assert.equal(isWishlistSaved(undefined, 'p1'), false);
    assert.equal(isWishlistSaved(null, 'p1'), false);
    assert.equal(isWishlistSaved({ items: [product] } as ProductList, 'p1'), true);
    assert.equal(isWishlistSaved({ items: [product] } as ProductList, 'p2'), false);
    assert.equal(isWishlistSaved({} as ProductList, 'p1'), false);

    const paginatedCache = {
      pages: [{ items: [product], total: 1, limit: 10, offset: 0 }],
      pageParams: [0],
    } as unknown as ProductList;
    assert.equal(isWishlistSaved(paginatedCache, 'p1'), false);
  });
});
