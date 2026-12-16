import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { env } from '@/config/env';
import { api } from '@/services/api';

import {
  getMarketComparison,
  getMyPriceComparison,
  getPriceHistory,
  getPricePrediction,
} from './marketService';

const comparison = {
  crop: 'Rice',
  availableCrops: ['Rice'],
  availableDistricts: ['Bogura', 'Dhaka'],
  summary: {
    highest: {
      district: 'Dhaka',
      pricePerKg: 70,
      originalPrice: 70,
      originalUnit: 'kg',
      date: '2026-11-05',
      source: 'District market office observation',
    },
    lowest: {
      district: 'Bogura',
      pricePerKg: 58,
      originalPrice: 58,
      originalUnit: 'kg',
      date: '2026-11-04',
      source: 'District market office observation',
    },
    averagePricePerKg: 64,
    districtCount: 2,
  },
  districts: [
    {
      district: 'Dhaka',
      pricePerKg: 70,
      originalPrice: 70,
      originalUnit: 'kg',
      date: '2026-11-05',
      source: 'District market office observation',
      previousPricePerKg: 60,
      deltaPerKg: 10,
      trend: 'up',
    },
  ],
};

const myComparison = {
  productId: 'p1',
  productName: { bn: 'চাল', en: 'Rice' },
  myPricePerKg: 60,
  myOriginalPrice: 60,
  myOriginalUnit: 'kg',
  observedMarket: {
    averagePricePerKg: 64,
    lowestPricePerKg: 58,
    highestPricePerKg: 70,
    sampleCount: 2,
    latestDate: '2026-11-05',
  },
  marketplaceAverage: null,
  benchmark: 'observed_market',
  diffPercent: -6.3,
  position: 'below_market',
};

const prediction = {
  sufficientData: true,
  crop: 'Rice',
  district: 'Dhaka',
  unit: 'kg',
  sampleCount: 21,
  firstDate: '2026-11-20',
  lastDate: '2026-12-10',
  latestObservedPrice: 70,
  movingAverage: 65,
  trendPerDay: 0.5,
  horizonDays: 7,
  points: [{ date: '2026-12-11', low: 55, high: 75 }],
  advisory: 'indicative_only',
};

const originalGet = api.get;
const originalApiConfigured = env.isApiConfigured;

afterEach(() => {
  api.get = originalGet;
  (env as { isApiConfigured: boolean }).isApiConfigured = originalApiConfigured;
});

describe('farmer marketService', () => {
  it('loads observed price history from GET /api/market', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.get = (async (url: string, config?: { params?: Record<string, unknown> }) => {
      assert.equal(url, '/api/market');
      assert.deepEqual(config?.params, { crop: 'Rice', limit: 10, offset: 0 });
      return {
        data: {
          items: [
            {
              id: 'obs-1',
              crop: 'Rice',
              district: 'Dhaka',
              date: '2026-11-05',
              price: 70,
              unit: 'kg',
              source: 'District market office observation',
              createdAt: '2026-11-05T00:00:00.000Z',
              updatedAt: '2026-11-05T00:00:00.000Z',
            },
          ],
          total: 1,
          limit: 10,
          offset: 0,
        },
      };
    }) as typeof api.get;

    const result = await getPriceHistory({ crop: 'Rice', limit: 10, offset: 0 });
    assert.equal(result.total, 1);
    assert.equal(result.items[0]?.unit, 'kg');
  });

  it('loads the district comparison and forwards date filters', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.get = (async (url: string, config?: { params?: Record<string, unknown> }) => {
      assert.equal(url, '/api/market/comparison');
      assert.deepEqual(config?.params, {
        crop: 'Rice',
        from: '2026-11-01',
        to: '2026-11-30',
      });
      return { data: comparison };
    }) as typeof api.get;

    const result = await getMarketComparison({
      crop: 'Rice',
      from: '2026-11-01',
      to: '2026-11-30',
    });
    assert.equal(result.summary?.highest.district, 'Dhaka');
    assert.equal(result.districts[0]?.trend, 'up');
  });

  it('loads one product comparison from GET /api/market/my-comparison', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.get = (async (url: string, config?: { params?: Record<string, unknown> }) => {
      assert.equal(url, '/api/market/my-comparison');
      assert.deepEqual(config?.params, { productId: 'p1' });
      return { data: myComparison };
    }) as typeof api.get;

    const result = await getMyPriceComparison('p1');
    assert.equal(result.benchmark, 'observed_market');
    assert.equal(result.position, 'below_market');
    assert.equal(result.observedMarket?.latestDate, '2026-11-05');
  });

  it('loads an advisory prediction from GET /api/market/prediction', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.get = (async (url: string, config?: { params?: Record<string, unknown> }) => {
      assert.equal(url, '/api/market/prediction');
      assert.deepEqual(config?.params, { crop: 'Rice', district: 'Dhaka', unit: 'kg' });
      return { data: prediction };
    }) as typeof api.get;

    const result = await getPricePrediction({ crop: 'Rice', district: 'Dhaka', unit: 'kg' });
    assert.equal(result.sufficientData, true);
    assert.equal(result.points[0]?.high, 75);
    assert.equal(result.advisory, 'indicative_only');
  });

  it('rejects malformed comparison payloads instead of rendering partial data', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.get = (async () => ({
      data: { ...comparison, summary: { ...comparison.summary, averagePricePerKg: '64' } },
    })) as unknown as typeof api.get;

    await assert.rejects(getMarketComparison({ crop: 'Rice' }), {
      code: 'INVALID_RESPONSE',
    });
  });
});
