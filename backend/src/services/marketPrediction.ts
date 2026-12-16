import { advancedFeatures } from '../config/advancedFeatures';
import type {
  MarketUnit,
  PricePredictionPoint,
  PricePredictionReason,
  PricePredictionResponse,
} from '../types/market';
import { toKilograms } from '../utils/units';

import { normalizeMarketText, pricePerKg, roundTo } from './marketComparison';
import type { MarketObservation } from './marketComparison';

const MS_PER_DAY = 86_400_000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type PricePredictionConfig = {
  minPoints: number;
  windowDays: number;
  maxAgeDays: number;
  horizonDays: number;
};

export type PricePredictionInput = {
  crop: string;
  district: string;
  unit?: MarketUnit;
  observations: MarketObservation[];
  now?: Date;
  config?: PricePredictionConfig;
};

function parseDay(value: string): number | null {
  if (!DATE_PATTERN.test(value)) return null;
  const parsed = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(parsed)) return null;
  return Math.floor(parsed / MS_PER_DAY);
}

function isoDay(day: number): string {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

function unavailable(
  input: PricePredictionInput,
  config: PricePredictionConfig,
  reason: PricePredictionReason,
): PricePredictionResponse {
  return {
    sufficientData: false,
    crop: input.crop,
    district: input.district,
    unit: input.unit ?? 'kg',
    sampleCount: 0,
    firstDate: null,
    lastDate: null,
    latestObservedPrice: null,
    movingAverage: null,
    trendPerDay: null,
    horizonDays: config.horizonDays,
    points: [],
    advisory: 'indicative_only',
    reason,
  };
}

/**
 * Least-squares slope over whole observation dates. The result is a BDT/kg
 * per-day trend computed only from stored observations.
 */
export function linearTrendPerDay(points: Array<{ day: number; price: number }>): number {
  if (points.length < 2) return 0;
  const firstDay = points[0]!.day;
  const x = points.map((point) => point.day - firstDay);
  const y = points.map((point) => point.price);
  const meanX = x.reduce((total, value) => total + value, 0) / x.length;
  const meanY = y.reduce((total, value) => total + value, 0) / y.length;
  let numerator = 0;
  let denominator = 0;
  for (let index = 0; index < x.length; index += 1) {
    const dx = x[index]! - meanX;
    numerator += dx * (y[index]! - meanY);
    denominator += dx * dx;
  }
  return denominator === 0 ? 0 : numerator / denominator;
}

/**
 * Produces a bounded indicative range from real stored priceHistory rows only.
 * There is no AI call, no bundled price and no claim of accuracy.
 */
export function buildPricePrediction(input: PricePredictionInput): PricePredictionResponse {
  const config = input.config ?? {
    minPoints: advancedFeatures.prediction.minPoints,
    windowDays: advancedFeatures.prediction.windowDays,
    maxAgeDays: advancedFeatures.prediction.maxAgeDays,
    horizonDays: advancedFeatures.prediction.horizonDays,
  };
  const selectedUnit = input.unit ?? 'kg';
  const cropKey = normalizeMarketText(input.crop);
  const districtKey = normalizeMarketText(input.district);
  if (!cropKey || !districtKey) return unavailable(input, config, 'missing_selection');

  const today = Math.floor((input.now ?? new Date()).getTime() / MS_PER_DAY);
  const windowStart = today - config.windowDays;
  const matched = input.observations
    .filter(
      (observation) =>
        normalizeMarketText(observation.crop) === cropKey &&
        normalizeMarketText(observation.district) === districtKey &&
        parseDay(observation.date) !== null,
    )
    .sort((left, right) => (left.date < right.date ? -1 : left.date > right.date ? 1 : 0));

  if (matched.length === 0) return unavailable(input, config, 'insufficient_data');

  const latestDay = parseDay(matched[matched.length - 1]!.date)!;
  if (latestDay > today || today - latestDay > config.maxAgeDays) {
    return unavailable(input, config, 'stale_data');
  }

  const windowed = matched.filter((observation) => parseDay(observation.date)! >= windowStart);
  if (windowed.length < config.minPoints) return unavailable(input, config, 'insufficient_data');

  const firstDay = parseDay(windowed[0]!.date)!;
  const lastDay = parseDay(windowed[windowed.length - 1]!.date)!;
  if (lastDay - firstDay < config.horizonDays) {
    return unavailable(input, config, 'insufficient_span');
  }

  const perKg = windowed.map((observation) => pricePerKg(observation.price, observation.unit));
  const movingAverageKg = perKg.reduce((total, value) => total + value, 0) / perKg.length;
  const trendKgPerDay = linearTrendPerDay(
    windowed.map((observation, index) => ({
      day: parseDay(observation.date)!,
      price: perKg[index]!,
    })),
  );
  const spreadKg = Math.max(...perKg.map((price) => Math.abs(price - movingAverageKg)));
  const unitFactor = toKilograms(1, selectedUnit);

  const points: PricePredictionPoint[] = [];
  for (let offset = 1; offset <= config.horizonDays; offset += 1) {
    const projectedKg = movingAverageKg + trendKgPerDay * offset;
    points.push({
      date: isoDay(lastDay + offset),
      low: roundTo(Math.max(0, projectedKg - spreadKg) * unitFactor),
      high: roundTo((projectedKg + spreadKg) * unitFactor),
    });
  }

  const latestObserved = pricePerKg(
    matched[matched.length - 1]!.price,
    matched[matched.length - 1]!.unit,
  );

  return {
    sufficientData: true,
    crop: matched[matched.length - 1]!.crop,
    district: matched[matched.length - 1]!.district,
    unit: selectedUnit,
    sampleCount: windowed.length,
    firstDate: windowed[0]!.date,
    lastDate: windowed[windowed.length - 1]!.date,
    latestObservedPrice: roundTo(latestObserved * unitFactor),
    movingAverage: roundTo(movingAverageKg * unitFactor),
    trendPerDay: roundTo(trendKgPerDay * unitFactor),
    horizonDays: config.horizonDays,
    points,
    advisory: 'indicative_only',
  };
}
