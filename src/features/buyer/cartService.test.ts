import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { env } from '@/config/env';
import { api } from '@/services/api';

import { addToCart, clearCart, getCart, removeCartItem, updateCartItem } from './cartService';

const cart = {
  items: [
    {
      productId: 'p1',
      sellerId: 'f1',
      name: { bn: 'আলু', en: 'Potato' },
      unit: 'kg',
      quantity: 2,
      minOrderQty: 1,
      stock: 10,
      unitPrice: 50,
      baseUnitPrice: 50,
      priceSource: 'base',
      lineTotal: 100,
      available: true,
    },
  ],
  total: 1,
  farmerCount: 1,
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const original = { get: api.get, post: api.post, patch: api.patch, delete: api.delete };
const originalApiConfigured = env.isApiConfigured;

afterEach(() => {
  api.get = original.get;
  api.post = original.post;
  api.patch = original.patch;
  api.delete = original.delete;
  (env as { isApiConfigured: boolean }).isApiConfigured = originalApiConfigured;
});

describe('buyer cartService', () => {
  it('loads cart from GET /api/cart', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.get = (async (url: string) => {
      assert.equal(url, '/api/cart');
      return { data: cart };
    }) as typeof api.get;
    const result = await getCart();
    assert.equal(result.total, 1);
    assert.equal(result.items[0]?.productId, 'p1');
  });

  it('adds an item through POST /api/cart/items', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.post = (async (url: string, body: unknown) => {
      assert.equal(url, '/api/cart/items');
      assert.deepEqual(body, { productId: 'p1', quantity: 2 });
      return { data: cart };
    }) as typeof api.post;
    const result = await addToCart('p1', 2);
    assert.equal(result.items[0]?.quantity, 2);
  });

  it('updates quantity through PATCH /api/cart/items/:productId', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.patch = (async (url: string, body: unknown) => {
      assert.equal(url, '/api/cart/items/p1');
      assert.deepEqual(body, { quantity: 3 });
      return { data: { ...cart, items: [{ ...cart.items[0], quantity: 3, lineTotal: 150 }] } };
    }) as typeof api.patch;
    const result = await updateCartItem('p1', 3);
    assert.equal(result.items[0]?.quantity, 3);
  });

  it('removes an item through DELETE /api/cart/items/:productId', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.delete = (async (url: string) => {
      assert.equal(url, '/api/cart/items/p1');
      return { data: { items: [], total: 0, farmerCount: 0 } };
    }) as typeof api.delete;
    const result = await removeCartItem('p1');
    assert.equal(result.total, 0);
  });

  it('clears cart through DELETE /api/cart', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.delete = (async (url: string) => {
      assert.equal(url, '/api/cart');
      return { data: { items: [], total: 0, farmerCount: 0 } };
    }) as typeof api.delete;
    const result = await clearCart();
    assert.deepEqual(result.items, []);
  });
});
