import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseStoredReport } from '../services/reports';
import {
  adminProductQuerySchema,
  adminReportQuerySchema,
  adminUserQuerySchema,
  createReportSchema,
  productModerationSchema,
  reportStatusSchema,
  userVerificationSchema,
} from './admin';

describe('Phase 12 admin validators', () => {
  it('bounds admin list queries and coerces verification filters', () => {
    const users = adminUserQuerySchema.parse({ verified: 'true', limit: '5' });
    assert.equal(users.verified, true);
    assert.equal(users.limit, 5);
    assert.equal(users.offset, 0);

    assert.equal(adminUserQuerySchema.safeParse({ limit: '101' }).success, false);
    assert.equal(adminUserQuerySchema.safeParse({ unknown: 'x' }).success, false);
    assert.equal(adminProductQuerySchema.safeParse({ moderation: 'hidden' }).success, true);
    assert.equal(adminProductQuerySchema.safeParse({ moderation: 'unknown' }).success, false);
    assert.equal(adminReportQuerySchema.safeParse({ status: 'in_review' }).success, true);
  });

  it('requires a reason for non-approval moderation and a note for closed reports', () => {
    assert.equal(productModerationSchema.safeParse({ status: 'approved' }).success, true);
    assert.equal(productModerationSchema.safeParse({ status: 'hidden' }).success, false);
    assert.equal(
      productModerationSchema.safeParse({ status: 'hidden', reason: 'Prohibited item' }).success,
      true,
    );
    assert.equal(reportStatusSchema.safeParse({ status: 'resolved' }).success, false);
    assert.equal(
      reportStatusSchema.safeParse({ status: 'resolved', resolutionNote: 'Reviewed and closed' })
        .success,
      true,
    );
    assert.equal(
      reportStatusSchema.safeParse({ status: 'in_review', resolutionNote: 'Too early' }).success,
      false,
    );
    assert.equal(userVerificationSchema.safeParse({ isVerified: 'yes' }).success, false);
  });

  it('accepts only bounded report input with a required target', () => {
    const valid = createReportSchema.parse({
      targetType: 'product',
      targetId: 'product_1',
      reason: 'quality',
      details: '  The item arrived damaged.  ',
    });
    assert.equal(valid.details, 'The item arrived damaged.');
    assert.equal(createReportSchema.safeParse({ targetType: 'product', reason: 'quality', details: 'A damaged item arrived' }).success, false);
    assert.equal(createReportSchema.safeParse({ targetType: 'other', reason: 'other', details: 'short' }).success, false);
  });

  it('serializes stored reports without leaking raw document fields', () => {
    const report = parseStoredReport({
      id: 'r1',
      reporterId: 'buyer1',
      reporterRole: 'buyer',
      targetType: 'order',
      targetId: 'o1',
      reason: 'delivery',
      details: 'Delivery was late.',
      status: 'open',
      internalNote: 'secret',
      createdAt: '2026-12-15T00:00:00.000Z',
      updatedAt: '2026-12-15T00:00:00.000Z',
    });
    assert.equal(report.id, 'r1');
    assert.equal(report.status, 'open');
    assert.equal('internalNote' in report, false);
  });
});
