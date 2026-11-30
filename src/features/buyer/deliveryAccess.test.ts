import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { canStartTransporterChat } from './deliveryAccess';

describe('buyer transporter chat entry', () => {
  it('allows a paid order with an assigned transporter', () => {
    assert.equal(canStartTransporterChat('paid', 'transporter-1'), true);
  });

  it('blocks a paid order with no assigned transporter', () => {
    assert.equal(canStartTransporterChat('paid', null), false);
  });

  it('blocks an assigned job before the order is paid', () => {
    assert.equal(canStartTransporterChat('accepted', 'transporter-1'), false);
  });
});
