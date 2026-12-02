import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { env } from '@/config/env';
import { api } from '@/services/api';

import { cancelBuyerOrder, createOrderCheckout, getBuyerOrder, listBuyerOrders } from './orderService';

const order = {
  id: 'o1',
  buyerId: 'b1',
  sellerIds: ['f1'],
  items: [
    {
      productId: 'p1',
      sellerId: 'f1',
      name: { bn: 'আলু', en: 'Potato' },
      quantity: 2,
      unitPrice: 50,
      baseUnitPrice: 50,
      priceSource: 'base',
      unit: 'kg',
    },
  ],
  status: 'pending',
  totalAmount: 100,
  deliveryFee: null,
  deliveryAddress: { addressLine: 'Road 1', district: 'Dhaka', phoneNumber: '01700000000' },
  stockAdjusted: false,
  statusHistory: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const original = { get: api.get, post: api.post };
const originalApiConfigured = env.isApiConfigured;

afterEach(() => {
  api.get = original.get;
  api.post = original.post;
  (env as { isApiConfigured: boolean }).isApiConfigured = originalApiConfigured;
});

describe('buyer orderService', () => {
  it('creates checkout through POST /api/orders', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.post = (async (url: string, body: unknown) => {
      assert.equal(url, '/api/orders');
      assert.deepEqual(body, {
        checkoutId: 'c1',
        deliveryAddress: { addressLine: 'Road 1', district: 'Dhaka', phoneNumber: '01700000000' },
      });
      return {
        data: {
          checkoutId: 'c1',
          orders: [order],
          orderIds: ['o1'],
          farmerCount: 1,
          itemCount: 1,
          totalAmount: 100,
          deliveryFee: null,
        },
      };
    }) as typeof api.post;
    const result = await createOrderCheckout({
      checkoutId: 'c1',
      deliveryAddress: { addressLine: 'Road 1', district: 'Dhaka', phoneNumber: '01700000000' },
    });
    assert.equal(result.orders[0]?.id, 'o1');
  });

  it('lists buyer orders through GET /api/orders/mine', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.get = (async (url: string, config?: unknown) => {
      assert.equal(url, '/api/orders/mine');
      assert.deepEqual(config, { params: { status: 'pending', limit: 20, offset: 0 } });
      return { data: { items: [order], total: 1, limit: 20, offset: 0 } };
    }) as typeof api.get;
    const result = await listBuyerOrders({ status: 'pending', limit: 20, offset: 0 });
    assert.equal(result.total, 1);
  });

  it('gets one buyer order through GET /api/orders/:id', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.get = (async (url: string) => {
      assert.equal(url, '/api/orders/o1');
      return { data: order };
    }) as typeof api.get;
    const result = await getBuyerOrder('o1');
    assert.equal(result.id, 'o1');
  });

  it('cancels an order through POST /api/orders/:id/cancel', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.post = (async (url: string, body: unknown) => {
      assert.equal(url, '/api/orders/o1/cancel');
      assert.deepEqual(body, { reason: 'Changed mind' });
      return { data: { ...order, status: 'cancelled', cancellationReason: 'Changed mind' } };
    }) as typeof api.post;
    const result = await cancelBuyerOrder('o1', 'Changed mind');
    assert.equal(result.status, 'cancelled');
  });
});
