import type { TranslationKey } from '@/i18n';

import type {
  MarketComparisonPosition,
  MarketTrend,
  MyPriceComparison,
} from './types';

/** Keeps every backend enum mapped to a locale key in one testable place. */
export function trendKey(trend: MarketTrend): TranslationKey {
  switch (trend) {
    case 'up':
      return 'farmer.market.trend.up';
    case 'down':
      return 'farmer.market.trend.down';
    case 'flat':
      return 'farmer.market.trend.flat';
    default:
      return 'farmer.market.trend.unknown';
  }
}

export function positionKey(position: MarketComparisonPosition): TranslationKey {
  switch (position) {
    case 'below_market':
      return 'farmer.market.position.below';
    case 'fair':
      return 'farmer.market.position.fair';
    case 'above_market':
      return 'farmer.market.position.above';
    default:
      return 'farmer.market.position.unknown';
  }
}

export function diffKey(position: MarketComparisonPosition): TranslationKey {
  switch (position) {
    case 'below_market':
      return 'farmer.market.diff.below';
    case 'fair':
      return 'farmer.market.diff.fair';
    case 'above_market':
      return 'farmer.market.diff.above';
    default:
      return 'farmer.market.diff.none';
  }
}

export function benchmarkKey(
  benchmark: MyPriceComparison['benchmark'],
): TranslationKey | null {
  if (benchmark === 'observed_market') return 'farmer.market.priceCheck.observedMarket';
  if (benchmark === 'marketplace') return 'farmer.market.priceCheck.marketplace';
  return null;
}

/** Below-market prices are favourable to buyers, so they use the positive tone. */
export function positionTone(position: MarketComparisonPosition): string {
  switch (position) {
    case 'below_market':
      return 'text-primary';
    case 'fair':
      return 'text-ink';
    case 'above_market':
      return 'text-warning';
    default:
      return 'text-muted';
  }
}
