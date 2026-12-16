import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { guidesForLocale, OFFLINE_GUIDES } from '../../constants/guides';

describe('bundled offline guides', () => {
  it('has matching Bangla and English entries awaiting expert review', () => {
    const bn = guidesForLocale('bn');
    const en = guidesForLocale('en');
    assert.equal(bn.length, en.length);
    assert.deepEqual(
      bn.map((guide) => guide.id),
      en.map((guide) => guide.id),
    );
    assert.ok(OFFLINE_GUIDES.every((guide) => guide.expertReview === 'pending'));
    assert.ok(OFFLINE_GUIDES.every((guide) => guide.title.length > 0 && guide.body.length > 0));
  });

  it('keeps guidance general and free of numeric prescriptions', () => {
    for (const guide of OFFLINE_GUIDES) {
      assert.equal(/[0-9]/.test(guide.body), false, guide.id);
      assert.equal(/%|\/(?:ha|kg|ml|mg)\b/i.test(guide.body), false, guide.id);
      assert.equal(/\b(paddy|rice|wheat|maize|tomato)\b/i.test(guide.body), false, guide.id);
    }
  });

  it('falls back to English for an unknown locale', () => {
    assert.deepEqual(guidesForLocale('en'), guidesForLocale('fr' as 'bn'));
  });
});
