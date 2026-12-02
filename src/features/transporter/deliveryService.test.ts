import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { env } from '@/config/env';
import { api } from '@/services/api';

import { getBuyerDelivery } from './deliveryService';

const delivery = {
  orderId: 'o1',
  orderStatus: 'assigned',
  transporterId: 't1',
  deliveryCode: null,
  location: null,
};

const originalGet = api.get;
const originalApiConfigured = env.isApiConfigured;

afterEach(() => {
  api.get = originalGet;
  (env as { isApiConfigured: boolean }).isApiConfigured = originalApiConfigured;
});

describe('deliveryService buyer action', () => {
  it('loads buyer delivery through GET /api/delivery/buyer/orders/:id/delivery', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.get = (async (url: string) => {
      assert.equal(url, '/api/delivery/buyer/orders/o1/delivery');
      return { data: delivery };
    }) as typeof api.get;

    const result = await getBuyerDelivery('o1');
    assert.equal(result.orderId, 'o1');
    assert.equal(result.transporterId, 't1');
    assert.equal(result.orderStatus, 'assigned');
  });
});
