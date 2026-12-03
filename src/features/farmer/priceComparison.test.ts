import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  benchmarkKey,
  diffKey,
  positionKey,
  positionTone,
  trendKey,
} from './priceComparison';

describe('farmer price comparison labels', () => {
  it('maps every district trend to a locale key', () => {
    assert.equal(trendKey('up'), 'farmer.market.trend.up');
    assert.equal(trendKey('down'), 'farmer.market.trend.down');
    assert.equal(trendKey('flat'), 'farmer.market.trend.flat');
    assert.equal(trendKey(null), 'farmer.market.trend.unknown');
  });

  it('maps the fairness position to a label and tone', () => {
    assert.equal(positionKey('below_market'), 'farmer.market.position.below');
    assert.equal(positionKey('fair'), 'farmer.market.position.fair');
    assert.equal(positionKey('above_market'), 'farmer.market.position.above');
    assert.equal(positionKey('no_benchmark'), 'farmer.market.position.unknown');

    assert.equal(positionTone('below_market'), 'text-primary');
    assert.equal(positionTone('fair'), 'text-ink');
    assert.equal(positionTone('above_market'), 'text-warning');
    assert.equal(positionTone('no_benchmark'), 'text-muted');
  });

  it('maps the diff sentence to the position', () => {
    assert.equal(diffKey('below_market'), 'farmer.market.diff.below');
    assert.equal(diffKey('fair'), 'farmer.market.diff.fair');
    assert.equal(diffKey('above_market'), 'farmer.market.diff.above');
    assert.equal(diffKey('no_benchmark'), 'farmer.market.diff.none');
  });

  it('names the benchmark that produced the verdict', () => {
    assert.equal(benchmarkKey('observed_market'), 'farmer.market.priceCheck.observedMarket');
    assert.equal(benchmarkKey('marketplace'), 'farmer.market.priceCheck.marketplace');
    assert.equal(benchmarkKey(null), null);
  });
});
