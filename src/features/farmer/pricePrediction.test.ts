import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { predictionReasonKey, predictionTrendKey } from './pricePrediction';

describe('farmer pricePrediction helpers', () => {
  it('maps every API reason to a localized advisory key', () => {
    assert.equal(
      predictionReasonKey('insufficient_data'),
      'farmer.market.prediction.insufficientData',
    );
    assert.equal(
      predictionReasonKey('insufficient_span'),
      'farmer.market.prediction.insufficientSpan',
    );
    assert.equal(predictionReasonKey('stale_data'), 'farmer.market.prediction.staleData');
    assert.equal(
      predictionReasonKey('missing_selection'),
      'farmer.market.prediction.missingSelection',
    );
    assert.equal(predictionReasonKey(), 'farmer.market.prediction.insufficientData');
  });

  it('maps a real trend to a non-accuracy-claiming direction label', () => {
    assert.equal(predictionTrendKey(0.5), 'farmer.market.prediction.trendUp');
    assert.equal(predictionTrendKey(-0.5), 'farmer.market.prediction.trendDown');
    assert.equal(predictionTrendKey(0), 'farmer.market.prediction.trendFlat');
    assert.equal(predictionTrendKey(null), 'farmer.market.prediction.trendFlat');
  });
});
