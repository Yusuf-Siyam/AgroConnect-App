import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  assertOnlineForWrite,
  createOfflineWriteError,
  isWriteBlocked,
  isWriteMethod,
  OFFLINE_WRITE_BLOCKED,
  setOfflineWriteBlock,
} from './networkStatus';

describe('offline write gate', () => {
  it('classifies only mutating HTTP methods as writes', () => {
    assert.equal(isWriteMethod(undefined), false);
    assert.equal(isWriteMethod('GET'), false);
    assert.equal(isWriteMethod('head'), false);
    assert.equal(isWriteMethod('OPTIONS'), false);
    assert.equal(isWriteMethod('post'), true);
    assert.equal(isWriteMethod('PUT'), true);
    assert.equal(isWriteMethod('patch'), true);
    assert.equal(isWriteMethod('DELETE'), true);
  });

  it('blocks writes with a stable code and no retry hint', () => {
    setOfflineWriteBlock(true);
    assert.equal(isWriteBlocked(), true);

    const error = createOfflineWriteError('post');
    assert.equal(error.code, OFFLINE_WRITE_BLOCKED);
    assert.deepEqual(error.config, { method: 'post' });
    assert.throws(() => assertOnlineForWrite('profile'), (caught: { code?: string }) => {
      assert.equal(caught.code, OFFLINE_WRITE_BLOCKED);
      return true;
    });

    setOfflineWriteBlock(false);
    assert.equal(isWriteBlocked(), false);
    assert.doesNotThrow(() => assertOnlineForWrite('profile'));
  });
});
