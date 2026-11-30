import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { isUnauthorizedError, notifyUnauthorized, setUnauthorizedHandler } from './api';

function axiosError(status?: number): unknown {
  return {
    isAxiosError: true,
    message: 'request failed',
    response: status === undefined ? undefined : { status },
  };
}

afterEach(() => setUnauthorizedHandler(null));

describe('API unauthorized handling', () => {
  it('recognizes only HTTP 401 responses', () => {
    assert.equal(isUnauthorizedError(axiosError(401)), true);
    assert.equal(isUnauthorizedError(axiosError(403)), false);
    assert.equal(isUnauthorizedError(axiosError()), false);
    assert.equal(isUnauthorizedError(new Error('offline')), false);
  });

  it('reports a 401 once to the registered handler', () => {
    let calls = 0;
    setUnauthorizedHandler(() => {
      calls += 1;
    });

    const error = axiosError(401);
    notifyUnauthorized(error);

    assert.equal(calls, 1);
  });

  it('ignores non-401 failures and cleared handlers', () => {
    let calls = 0;
    setUnauthorizedHandler(() => {
      calls += 1;
    });

    notifyUnauthorized(axiosError(500));
    setUnauthorizedHandler(null);
    notifyUnauthorized(axiosError(401));

    assert.equal(calls, 0);
  });
});
