import { z } from 'zod';

import { api, assertApiConfigured, toApiError } from '@/services/api';

import {
  MARKET_UNITS,
  type MarketComparison,
  type MarketUnit,
  type MyPriceComparison,
  type PriceHistory,
  type PricePrediction,
} from './types';

const pricePointSchema = z.object({
  id: z.string(),
  crop: z.string(),
  district: z.string(),
  date: z.string(),
  price: z.number(),
  unit: z.enum(MARKET_UNITS),
  source: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const priceHistorySchema = z.object({
  items: z.array(pricePointSchema),
  total: z.number().int(),
  limit: z.number().int(),
  offset: z.number().int(),
});

const priceSnapshotSchema = z.object({
  district: z.string(),
  pricePerKg: z.number(),
  originalPrice: z.number(),
  originalUnit: z.enum(MARKET_UNITS),
  date: z.string(),
  source: z.string(),
});

const districtComparisonSchema = priceSnapshotSchema.extend({
  previousPricePerKg: z.number().optional(),
  deltaPerKg: z.number().optional(),
  trend: z.enum(['up', 'down', 'flat']).nullable(),
});

const marketComparisonSchema = z.object({
  crop: z.string().nullable(),
  availableCrops: z.array(z.string()),
  availableDistricts: z.array(z.string()),
  summary: z
    .object({
      highest: priceSnapshotSchema,
      lowest: priceSnapshotSchema,
      averagePricePerKg: z.number(),
      districtCount: z.number().int(),
    })
    .nullable(),
  districts: z.array(districtComparisonSchema),
});

const priceBenchmarkSchema = z.object({
  averagePricePerKg: z.number(),
  lowestPricePerKg: z.number(),
  highestPricePerKg: z.number(),
  sampleCount: z.number().int(),
});

const myPriceComparisonSchema = z.object({
  productId: z.string(),
  productName: z.object({ bn: z.string(), en: z.string() }),
  myPricePerKg: z.number(),
  myOriginalPrice: z.number(),
  myOriginalUnit: z.enum(['kg', 'gram', 'mon', 'ton']),
  observedMarket: priceBenchmarkSchema
    .extend({ latestDate: z.string() })
    .nullable(),
  marketplaceAverage: priceBenchmarkSchema.nullable(),
  benchmark: z.enum(['observed_market', 'marketplace']).nullable(),
  diffPercent: z.number().nullable(),
  position: z.enum(['below_market', 'fair', 'above_market', 'no_benchmark']),
});

const pricePredictionSchema = z.object({
  sufficientData: z.boolean(),
  crop: z.string(),
  district: z.string(),
  unit: z.enum(MARKET_UNITS),
  sampleCount: z.number().int(),
  firstDate: z.string().nullable(),
  lastDate: z.string().nullable(),
  latestObservedPrice: z.number().nullable(),
  movingAverage: z.number().nullable(),
  trendPerDay: z.number().nullable(),
  horizonDays: z.number().int(),
  points: z.array(z.object({ date: z.string(), low: z.number(), high: z.number() })),
  advisory: z.literal('indicative_only'),
  reason: z
    .enum(['missing_selection', 'insufficient_data', 'insufficient_span', 'stale_data'])
    .optional(),
});

function parseOrThrow<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw { code: 'INVALID_RESPONSE', message: 'Unexpected API response' } as const;
  }
  return result.data;
}

export async function getPriceHistory(params: {
  crop?: string;
  district?: string;
  from?: string;
  to?: string;
  limit?: number;
  offset?: number;
}): Promise<PriceHistory> {
  assertApiConfigured();
  try {
    const response = await api.get('/api/market', { params });
    return parseOrThrow(priceHistorySchema, response.data);
  } catch (error) {
    throw toApiError(error);
  }
}

export async function getMarketComparison(params: {
  crop?: string;
  from?: string;
  to?: string;
}): Promise<MarketComparison> {
  assertApiConfigured();
  try {
    const response = await api.get('/api/market/comparison', { params });
    return parseOrThrow(marketComparisonSchema, response.data);
  } catch (error) {
    throw toApiError(error);
  }
}

export async function getMyPriceComparison(productId: string): Promise<MyPriceComparison> {
  assertApiConfigured();
  try {
    const response = await api.get('/api/market/my-comparison', {
      params: { productId },
    });
    return parseOrThrow(myPriceComparisonSchema, response.data);
  } catch (error) {
    throw toApiError(error);
  }
}

export async function getPricePrediction(params: {
  crop: string;
  district: string;
  unit?: MarketUnit;
}): Promise<PricePrediction> {
  assertApiConfigured();
  try {
    const response = await api.get('/api/market/prediction', { params });
    return parseOrThrow(pricePredictionSchema, response.data);
  } catch (error) {
    throw toApiError(error);
  }
}
