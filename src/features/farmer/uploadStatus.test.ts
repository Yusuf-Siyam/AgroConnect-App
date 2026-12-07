import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { uploadStatusState } from './uploadStatus';

describe('image upload availability state', () => {
  it('shows loading while checking the backend upload config', () => {
    assert.equal(
      uploadStatusState({ isPending: true, isError: false, enabled: undefined }),
      'loading',
    );
  });

  it('shows a connection error when the config request fails', () => {
    assert.equal(
      uploadStatusState({ isPending: false, isError: true, enabled: undefined }),
      'error',
    );
    assert.equal(
      uploadStatusState({ isPending: false, isError: true, enabled: false }),
      'error',
    );
  });

  it('shows not configured only after a successful false response', () => {
    assert.equal(
      uploadStatusState({ isPending: false, isError: false, enabled: false }),
      'disabled',
    );
    assert.equal(
      uploadStatusState({ isPending: false, isError: false, enabled: true }),
      'enabled',
    );
  });

  it('does not infer disabled from missing data', () => {
    assert.equal(
      uploadStatusState({ isPending: false, isError: false, enabled: undefined }),
      'loading',
    );
  });
});
