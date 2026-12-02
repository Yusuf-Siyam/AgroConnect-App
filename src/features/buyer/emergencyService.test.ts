import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { env } from '@/config/env';
import { api } from '@/services/api';

import { listEmergencyDeals } from './emergencyService';

const deal = {
  id: 'e1',
  farmerId: 'f1',
  productId: 'p1',
  originalPrice: 100,
  discountPercent: 20,
  discountedPrice: 80,
  unit: 'kg',
  availableQty: 10,
  soldQty: 0,
  expiresAt: '2026-12-01T00:00:00.000Z',
  status: 'active',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  productName: { bn: 'আলু', en: 'Potato' },
  productImages: [],
  farmerDisplayName: '[DEMO] Farmer',
  district: 'Dhaka',
};

const originalGet = api.get;
const originalApiConfigured = env.isApiConfigured;

afterEach(() => {
  api.get = originalGet;
  (env as { isApiConfigured: boolean }).isApiConfigured = originalApiConfigured;
});

describe('buyer emergencyService', () => {
  it('lists public emergency deals from GET /api/emergency-listings/public', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.get = (async (url: string, config?: unknown) => {
      assert.equal(url, '/api/emergency-listings/public');
      assert.deepEqual(config, { params: { limit: 100 } });
      return { data: { items: [deal], total: 1, limit: 100, offset: 0 } };
    }) as typeof api.get;

    const result = await listEmergencyDeals();
    assert.equal(result[0]?.id, 'e1');
    assert.equal(result[0]?.discountedPrice, 80);
  });
});
