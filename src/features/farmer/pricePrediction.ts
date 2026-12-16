import type { TranslationKey } from '@/i18n';

import type { PricePredictionReason } from './types';

/** Stable API reason codes mapped to localized advisory copy. */
export function predictionReasonKey(reason?: PricePredictionReason): TranslationKey {
  switch (reason) {
    case 'insufficient_data':
      return 'farmer.market.prediction.insufficientData';
    case 'insufficient_span':
      return 'farmer.market.prediction.insufficientSpan';
    case 'stale_data':
      return 'farmer.market.prediction.staleData';
    case 'missing_selection':
      return 'farmer.market.prediction.missingSelection';
    default:
      return 'farmer.market.prediction.insufficientData';
  }
}

export function predictionTrendKey(trendPerDay: number | null): TranslationKey {
  if (trendPerDay === null || trendPerDay === 0) return 'farmer.market.prediction.trendFlat';
  return trendPerDay > 0
    ? 'farmer.market.prediction.trendUp'
    : 'farmer.market.prediction.trendDown';
}
