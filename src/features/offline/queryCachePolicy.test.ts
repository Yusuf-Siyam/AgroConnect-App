import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isPersistableQueryKey } from './queryCachePolicy';

describe('offline query cache allow-list', () => {
  it('allows only explicit read-only product, category, guide, weather and price prefixes', () => {
    assert.equal(isPersistableQueryKey(['buyer', 'categories']), true);
    assert.equal(isPersistableQueryKey(['buyer', 'marketplace', { search: 'rice' }]), true);
    assert.equal(isPersistableQueryKey(['buyer', 'product', 'p1']), true);
    assert.equal(isPersistableQueryKey(['farmer', 'products', 'all']), true);
    assert.equal(isPersistableQueryKey(['farmer', 'product', 'p1']), true);
    assert.equal(isPersistableQueryKey(['farmer', 'inventory', 'i1']), true);
    assert.equal(isPersistableQueryKey(['farmer', 'weather', { district: 'Dhaka' }]), true);
    assert.equal(isPersistableQueryKey(['farmer', 'market', 'history', { crop: 'rice' }]), true);
    assert.equal(isPersistableQueryKey(['farmer', 'market', 'comparison', 'rice']), true);
    assert.equal(isPersistableQueryKey(['farmer', 'market', 'prediction', 'rice', 'Dhaka']), true);
    assert.equal(isPersistableQueryKey(['guides', 'bn']), true);
  });

  it('denies private state, writes and near-miss prefixes', () => {
    assert.equal(isPersistableQueryKey(['notifications']), false);
    assert.equal(isPersistableQueryKey(['buyer', 'cart']), false);
    assert.equal(isPersistableQueryKey(['buyer', 'orders']), false);
    assert.equal(isPersistableQueryKey(['farmer', 'orders']), false);
    assert.equal(isPersistableQueryKey(['ai', 'conversations']), false);
    assert.equal(isPersistableQueryKey(['reputation', 'f1']), false);
    assert.equal(isPersistableQueryKey(['farmer', 'groups']), false);
    assert.equal(isPersistableQueryKey(['buyer', 'emergency-deals']), false);
    assert.equal(isPersistableQueryKey(['farmer', 'product-batches']), false);
    assert.equal(isPersistableQueryKey(['farmer', 'market', 'my-comparison', 'p1']), false);
    assert.equal(isPersistableQueryKey(['buyer', 'categories-private']), false);
    assert.equal(isPersistableQueryKey(['buyer']), false);
  });
});
