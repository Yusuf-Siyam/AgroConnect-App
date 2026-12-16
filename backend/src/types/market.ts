import type { ProductUnit } from './product';

/**
 * Market observations accept every supported unit so stored records can be
 * normalized to BDT per kg without inventing a conversion.
 */
export const MARKET_UNITS = ['kg', 'gram', 'mon', 'ton'] as const;

export type MarketUnit = (typeof MARKET_UNITS)[number];

export type PricePoint = {
  id: string;
  crop: string;
  district: string;
  date: string;
  price: number;
  unit: MarketUnit;
  source: string;
  createdAt: string;
  updatedAt: string;
};

export type PriceHistoryResponse = {
  items: PricePoint[];
  total: number;
  limit: number;
  offset: number;
};

export type MarketTrend = 'up' | 'down' | 'flat' | null;

export type MarketPriceSnapshot = {
  district: string;
  pricePerKg: number;
  originalPrice: number;
  originalUnit: MarketUnit;
  date: string;
  source: string;
};

export type MarketDistrictComparison = MarketPriceSnapshot & {
  previousPricePerKg?: number;
  deltaPerKg?: number;
  trend: MarketTrend;
};

export type MarketComparisonSummary = {
  highest: MarketPriceSnapshot;
  lowest: MarketPriceSnapshot;
  averagePricePerKg: number;
  districtCount: number;
};

export type MarketComparisonResponse = {
  /** Echoes the selected crop, or the auto-selected observed crop when available. */
  crop: string | null;
  availableCrops: string[];
  availableDistricts: string[];
  summary: MarketComparisonSummary | null;
  districts: MarketDistrictComparison[];
};

export type PriceBenchmark = {
  averagePricePerKg: number;
  lowestPricePerKg: number;
  highestPricePerKg: number;
  sampleCount: number;
};

export type ObservedMarketBenchmark = PriceBenchmark & {
  latestDate: string;
};

export type MarketComparisonPosition =
  | 'below_market'
  | 'fair'
  | 'above_market'
  | 'no_benchmark';

export type MyPriceComparisonResponse = {
  productId: string;
  productName: { bn: string; en: string };
  myPricePerKg: number;
  myOriginalPrice: number;
  myOriginalUnit: ProductUnit;
  observedMarket: ObservedMarketBenchmark | null;
  marketplaceAverage: PriceBenchmark | null;
  /** Primary benchmark used for the verdict, never both merged together. */
  benchmark: 'observed_market' | 'marketplace' | null;
  diffPercent: number | null;
  position: MarketComparisonPosition;
};

/** Stable codes: the mobile app localizes them; the API never sends UI prose. */
export type PricePredictionReason =
  | 'missing_selection'
  | 'insufficient_data'
  | 'insufficient_span'
  | 'stale_data';

export type PricePredictionAdvisory = 'indicative_only';

export type PricePredictionPoint = {
  date: string;
  low: number;
  high: number;
};

export type PricePredictionResponse = {
  sufficientData: boolean;
  crop: string;
  district: string;
  unit: MarketUnit;
  sampleCount: number;
  firstDate: string | null;
  lastDate: string | null;
  latestObservedPrice: number | null;
  movingAverage: number | null;
  trendPerDay: number | null;
  horizonDays: number;
  points: PricePredictionPoint[];
  advisory: PricePredictionAdvisory;
  reason?: PricePredictionReason;
};
