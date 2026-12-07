import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { photoStatusState } from './photoStatusState';

describe('AI photo status state', () => {
  it('shows loading while the status request is in flight', () => {
    assert.equal(
      photoStatusState({ isPending: true, isError: false, photoAdviceConfigured: undefined }),
      'loading',
    );
  });

  it('shows an error instead of disabled when the status request fails', () => {
    assert.equal(
      photoStatusState({ isPending: false, isError: true, photoAdviceConfigured: undefined }),
      'error',
    );
    assert.equal(
      photoStatusState({ isPending: false, isError: true, photoAdviceConfigured: false }),
      'error',
    );
  });

  it('shows disabled only after a successful false response', () => {
    assert.equal(
      photoStatusState({ isPending: false, isError: false, photoAdviceConfigured: false }),
      'disabled',
    );
    assert.equal(
      photoStatusState({ isPending: false, isError: false, photoAdviceConfigured: true }),
      'enabled',
    );
  });

  it('does not treat a missing successful value as disabled', () => {
    assert.equal(
      photoStatusState({ isPending: false, isError: false, photoAdviceConfigured: undefined }),
      'loading',
    );
  });
});
