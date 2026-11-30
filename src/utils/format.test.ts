import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { formatDateTime, formatMoney } from './units';

describe('buyer formatting helpers', () => {
  it('formats a UTC value in Asia/Dhaka instead of the device timezone', () => {
    assert.equal(formatDateTime('2026-01-01T18:00:00.000Z', 'en', { dateOnly: true }), 'Jan 2, 2026');
  });

  it('returns an empty string for an invalid date so callers can localize the fallback', () => {
    assert.equal(formatDateTime('not-a-date', 'bn'), '');
  });

  it('renders BDT amounts with a caller-supplied localized currency label', () => {
    assert.equal(formatMoney(1234.5, 'en', 'BDT'), '1,234.5 BDT');
  });
});
