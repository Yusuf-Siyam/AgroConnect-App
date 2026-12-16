import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  OFFLINE_CACHE_STORAGE_KEY,
  offlineCacheMaxAgeHours,
  offlineCacheMaxAgeMs,
} from './offlineCache';

describe('offline cache configuration', () => {
  it('uses a versioned storage key and a bounded millisecond age', () => {
    assert.equal(OFFLINE_CACHE_STORAGE_KEY, 'agroconnect-query-cache-v1');
    assert.ok(offlineCacheMaxAgeHours >= 1 && offlineCacheMaxAgeHours <= 24 * 30);
    assert.equal(offlineCacheMaxAgeMs, offlineCacheMaxAgeHours * 60 * 60 * 1000);
  });
});
