import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildMarketComparison,
  buildMarketplaceBenchmark,
  buildMyPriceComparison,
  buildObservedMarketBenchmark,
  comparisonPosition,
  pricePerKg,
  roundTo,
  type ComparisonProduct,
  type MarketObservation,
  type MarketplacePriceProduct,
} from './marketComparison';

function observation(overrides: Partial<MarketObservation>): MarketObservation {
  return {
    crop: 'Rice',
    district: 'Dhaka',
    date: '2026-11-01',
    price: 60,
    unit: 'kg',
    source: 'District market office observation',
    ...overrides,
  };
}

describe('market comparison unit normalization', () => {
  it('converts kg, gram, mon and ton prices to BDT per kg', () => {
    assert.equal(pricePerKg(60, 'kg'), 60);
    assert.equal(pricePerKg(1, 'gram'), 1_000);
    assert.equal(pricePerKg(50, 'mon'), 1.25);
    assert.equal(pricePerKg(40_000, 'ton'), 40);
  });

  it('rounds values to the requested precision', () => {
    assert.equal(roundTo(63.333333, 2), 63.33);
    assert.equal(roundTo(-5.04, 1), -5);
    assert.equal(roundTo(-6.25, 1), -6.3);
  });
});

describe('district comparison summary and trends', () => {
  const observations: MarketObservation[] = [
    observation({ district: 'Dhaka', date: '2026-11-01', price: 60 }),
    observation({ district: 'Dhaka', date: '2026-11-03', price: 68 }),
    observation({ district: 'Dhaka', date: '2026-11-05', price: 70 }),
    observation({ district: 'Bogura', date: '2026-11-04', price: 58 }),
    observation({ district: 'Bogura', date: '2026-11-05', price: 58 }),
    observation({ district: 'Sylhet', date: '2026-11-05', price: 62 }),
    observation({ district: 'Faridpur', date: '2026-11-03', price: 50, unit: 'mon' }),
  ];

  it('computes latest, previous, delta and trend per district', () => {
    const result = buildMarketComparison(observations, { crop: 'rice' });
    assert.equal(result.crop, 'rice');
    assert.deepEqual(result.availableCrops, ['Rice']);
    assert.deepEqual(result.availableDistricts, ['Bogura', 'Dhaka', 'Faridpur', 'Sylhet']);

    const dhaka = result.districts.find((district) => district.district === 'Dhaka');
    assert.equal(dhaka?.pricePerKg, 70);
    assert.equal(dhaka?.previousPricePerKg, 68);
    assert.equal(dhaka?.deltaPerKg, 2);
    assert.equal(dhaka?.trend, 'up');
    assert.equal(dhaka?.originalPrice, 70);
    assert.equal(dhaka?.originalUnit, 'kg');

    const bogura = result.districts.find((district) => district.district === 'Bogura');
    assert.equal(bogura?.trend, 'flat');
    assert.equal(bogura?.deltaPerKg, 0);

    const sylhet = result.districts.find((district) => district.district === 'Sylhet');
    assert.equal(sylhet?.trend, null);
    assert.equal(sylhet?.previousPricePerKg, undefined);

    const faridpur = result.districts.find((district) => district.district === 'Faridpur');
    assert.equal(faridpur?.pricePerKg, 1.25);
    assert.equal(faridpur?.originalUnit, 'mon');
  });

  it('computes highest, lowest, average and descending district order', () => {
    const result = buildMarketComparison(observations, { crop: 'Rice' });
    assert.equal(result.summary?.highest.district, 'Dhaka');
    assert.equal(result.summary?.highest.pricePerKg, 70);
    assert.equal(result.summary?.lowest.district, 'Faridpur');
    assert.equal(result.summary?.lowest.pricePerKg, 1.25);
    assert.equal(result.summary?.averagePricePerKg, roundTo((70 + 58 + 62 + 1.25) / 4));
    assert.equal(result.summary?.districtCount, 4);
    assert.deepEqual(
      result.districts.map((district) => district.district),
      ['Dhaka', 'Sylhet', 'Bogura', 'Faridpur'],
    );
  });

  it('auto-selects an available crop and returns a clean empty state', () => {
    const auto = buildMarketComparison(observations);
    assert.equal(auto.crop, 'Rice');
    assert.ok(auto.summary);

    const empty = buildMarketComparison(observations, { crop: 'Unknown crop' });
    assert.equal(empty.crop, 'Unknown crop');
    assert.equal(empty.summary, null);
    assert.deepEqual(empty.districts, []);
    assert.deepEqual(empty.availableCrops, ['Rice']);
  });

  it('applies from/to date bounds before comparing', () => {
    const result = buildMarketComparison(observations, {
      crop: 'Rice',
      from: '2026-11-04',
      to: '2026-11-05',
    });
    assert.equal(result.districts.length, 3);
    const dhaka = result.districts.find((district) => district.district === 'Dhaka');
    // The previous Dhaka point is outside the requested window, so no trend is
    // claimed from data the caller asked to exclude.
    assert.equal(dhaka?.trend, null);
    assert.equal(dhaka?.previousPricePerKg, undefined);
    assert.ok(result.districts.every((district) => district.date >= '2026-11-04'));
    assert.ok(result.districts.every((district) => district.date <= '2026-11-05'));
  });
});

describe('fairness position thresholds', () => {
  it('classifies below, fair, above and no benchmark', () => {
    assert.equal(comparisonPosition(-16.7), 'below_market');
    assert.equal(comparisonPosition(-5), 'below_market');
    assert.equal(comparisonPosition(-4.9), 'fair');
    assert.equal(comparisonPosition(0), 'fair');
    assert.equal(comparisonPosition(4.9), 'fair');
    assert.equal(comparisonPosition(5), 'above_market');
    assert.equal(comparisonPosition(8.3), 'above_market');
    assert.equal(comparisonPosition(null), 'no_benchmark');
  });
});

describe('my price benchmarks', () => {
  const product: ComparisonProduct = {
    id: 'my-product',
    sellerId: 'farmer-1',
    name: { bn: 'মিনিকেট চাল', en: 'Miniket Rice' },
    category: 'rice',
    price: 60,
    unit: 'kg',
    harvestInfo: { variety: 'BR-11' },
  };

  it('matches observed market by product name/variety and uses the latest per district', () => {
    const observed = buildObservedMarketBenchmark(
      [
        observation({ crop: 'Rice', district: 'Dhaka', date: '2026-11-01', price: 50 }),
        observation({ crop: 'Rice', district: 'Dhaka', date: '2026-11-05', price: 70 }),
        observation({ crop: 'Miniket Rice', district: 'Bogura', date: '2026-11-04', price: 58 }),
        observation({ crop: 'Potato', district: 'Sylhet', date: '2026-11-05', price: 20 }),
      ],
      product,
    );

    assert.equal(observed?.sampleCount, 2);
    assert.equal(observed?.averagePricePerKg, 64);
    assert.equal(observed?.lowestPricePerKg, 58);
    assert.equal(observed?.highestPricePerKg, 70);
    assert.equal(observed?.latestDate, '2026-11-05');
  });

  it('returns null when no observed prices match', () => {
    assert.equal(
      buildObservedMarketBenchmark(
        [observation({ crop: 'Potato', district: 'Dhaka' })],
        product,
      ),
      null,
    );
  });

  it('aggregates only other active, in-stock listings in the same category', () => {
    const products: MarketplacePriceProduct[] = [
      {
        id: 'other-1',
        sellerId: 'farmer-2',
        category: 'rice',
        price: 70,
        unit: 'kg',
        stock: 5,
        status: 'active',
        deleted: false,
      },
      {
        id: 'other-2',
        sellerId: 'farmer-3',
        category: 'rice',
        price: 2000,
        unit: 'mon',
        stock: 2,
        status: 'active',
        deleted: false,
      },
      {
        id: 'other-out',
        sellerId: 'farmer-4',
        category: 'rice',
        price: 10,
        unit: 'kg',
        stock: 0,
        status: 'active',
        deleted: false,
      },
      {
        id: 'other-other-category',
        sellerId: 'farmer-5',
        category: 'potato',
        price: 999,
        unit: 'kg',
        stock: 5,
        status: 'active',
        deleted: false,
      },
      {
        id: 'my-product',
        sellerId: 'farmer-1',
        category: 'rice',
        price: 60,
        unit: 'kg',
        stock: 5,
        status: 'active',
        deleted: false,
      },
    ];

    const benchmark = buildMarketplaceBenchmark(products, {
      category: 'rice',
      farmerId: 'farmer-1',
      excludeProductId: 'my-product',
    });
    assert.equal(benchmark?.sampleCount, 2);
    assert.equal(benchmark?.averagePricePerKg, 60);
    assert.equal(benchmark?.lowestPricePerKg, 50);
    assert.equal(benchmark?.highestPricePerKg, 70);
  });

  it('builds a full verdict from observed market first and never exposes seller ids', () => {
    const result = buildMyPriceComparison({
      farmerId: 'farmer-1',
      product,
      observations: [observation({ crop: 'Rice', district: 'Dhaka', price: 70 })],
      marketplaceProducts: [
        {
          id: 'other-1',
          sellerId: 'farmer-2',
          category: 'rice',
          price: 80,
          unit: 'kg',
          stock: 5,
          status: 'active',
          deleted: false,
        },
      ],
    });

    assert.equal(result.productId, 'my-product');
    assert.equal(result.myPricePerKg, 60);
    assert.equal(result.benchmark, 'observed_market');
    assert.equal(result.observedMarket?.averagePricePerKg, 70);
    assert.equal(result.marketplaceAverage?.averagePricePerKg, 80);
    assert.equal(result.diffPercent, -14.3);
    assert.equal(result.position, 'below_market');
    assert.equal('sellerId' in result, false);
    assert.equal(JSON.stringify(result).includes('farmer-2'), false);
  });

  it('reports no benchmark when neither real source has data', () => {
    const result = buildMyPriceComparison({
      farmerId: 'farmer-1',
      product: { ...product, category: 'unlisted-category' },
      observations: [],
      marketplaceProducts: [],
    });
    assert.equal(result.benchmark, null);
    assert.equal(result.observedMarket, null);
    assert.equal(result.marketplaceAverage, null);
    assert.equal(result.diffPercent, null);
    assert.equal(result.position, 'no_benchmark');
  });
});
