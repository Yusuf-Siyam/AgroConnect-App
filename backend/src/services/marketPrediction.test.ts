import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { MarketObservation } from './marketComparison';
import { buildPricePrediction, linearTrendPerDay } from './marketPrediction';

const NOW = new Date('2026-12-15T00:00:00.000Z');
const CONFIG = {
  minPoints: 20,
  windowDays: 30,
  maxAgeDays: 120,
  horizonDays: 7,
};

function observations(count: number, start = '2026-11-20'): MarketObservation[] {
  const first = Date.parse(`${start}T00:00:00.000Z`);
  return Array.from({ length: count }, (_, index) => ({
    crop: 'Rice',
    district: 'Dhaka',
    date: new Date(first + index * 86_400_000).toISOString().slice(0, 10),
    price: 60 + index * 0.5,
    unit: 'kg',
    source: 'District market office observation',
  }));
}

describe('marketPrediction', () => {
  it('computes a bounded seven-day range from stored observations only', () => {
    const result = buildPricePrediction({
      crop: ' rice ',
      district: 'dhaka',
      observations: observations(21),
      now: NOW,
      config: CONFIG,
    });

    assert.equal(result.sufficientData, true);
    assert.equal(result.reason, undefined);
    assert.equal(result.sampleCount, 21);
    assert.equal(result.firstDate, '2026-11-20');
    assert.equal(result.lastDate, '2026-12-10');
    assert.equal(result.horizonDays, 7);
    assert.equal(result.points.length, 7);
    assert.equal(result.points[0]?.date, '2026-12-11');
    assert.equal(result.points[6]?.date, '2026-12-17');
    assert.equal(result.advisory, 'indicative_only');
    assert.equal(result.crop, 'Rice');
    assert.equal(result.district, 'Dhaka');
    assert.ok(result.movingAverage && result.movingAverage > 60);
    assert.ok(result.trendPerDay && result.trendPerDay > 0);
    for (const point of result.points) {
      assert.ok(point.low >= 0);
      assert.ok(point.low <= point.high);
      assert.ok(Number.isFinite(point.low) && Number.isFinite(point.high));
    }
  });

  it('converts the same observed trend into the requested displayed unit', () => {
    const kg = buildPricePrediction({
      crop: 'Rice',
      district: 'Dhaka',
      observations: observations(21),
      now: NOW,
      config: CONFIG,
    });
    const mon = buildPricePrediction({
      crop: 'Rice',
      district: 'Dhaka',
      unit: 'mon',
      observations: observations(21),
      now: NOW,
      config: CONFIG,
    });

    assert.equal(mon.unit, 'mon');
    assert.ok(mon.movingAverage && kg.movingAverage);
    assert.ok(Math.abs(mon.movingAverage / kg.movingAverage - 40) < 0.001);
    assert.ok(mon.points.every((point, index) => point.low >= kg.points[index]!.low));
  });

  it('withholds predicted numbers when points, span, selection or freshness is insufficient', () => {
    const cases = [
      {
        input: {
          crop: 'Rice',
          district: 'Dhaka',
          observations: observations(5),
          now: NOW,
          config: CONFIG,
        },
        reason: 'insufficient_data',
      },
      {
        input: {
          crop: 'Rice',
          district: 'Dhaka',
          observations: observations(20, '2026-07-20'),
          now: NOW,
          config: CONFIG,
        },
        reason: 'stale_data',
      },
      {
        input: {
          crop: 'Rice',
          district: 'Dhaka',
          observations: Array.from({ length: 20 }, () => ({
            crop: 'Rice',
            district: 'Dhaka',
            date: '2026-12-10',
            price: 60,
            unit: 'kg' as const,
            source: 'District market office observation',
          })),
          now: NOW,
          config: CONFIG,
        },
        reason: 'insufficient_span',
      },
      {
        input: {
          crop: ' ',
          district: 'Dhaka',
          observations: observations(21),
          now: NOW,
          config: CONFIG,
        },
        reason: 'missing_selection',
      },
    ] as const;

    for (const testCase of cases) {
      const result = buildPricePrediction(testCase.input);
      assert.equal(result.sufficientData, false);
      assert.equal(result.reason, testCase.reason);
      assert.deepEqual(result.points, []);
      assert.equal(result.latestObservedPrice, null);
      assert.equal(result.movingAverage, null);
      assert.equal(result.trendPerDay, null);
      assert.equal(result.advisory, 'indicative_only');
    }
  });

  it('computes the least-squares trend over whole observation dates', () => {
    const slope = linearTrendPerDay([
      { day: 0, price: 10 },
      { day: 1, price: 12 },
      { day: 2, price: 14 },
      { day: 3, price: 16 },
    ]);
    assert.equal(slope, 2);
  });
});
