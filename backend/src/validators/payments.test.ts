import test from 'node:test';
import assert from 'node:assert/strict';

import {
  initiatePaymentSchema,
  paymentCallbackSchema,
  paymentHistoryQuerySchema,
  refundPaymentSchema,
} from './payments';

test('initiatePaymentSchema accepts valid buyer payload', () => {
  const parsed = initiatePaymentSchema.parse({
    orderId: 'order-1',
    provider: 'bkash',
    idempotencyKey: '550e8400-e29b-41d4-a716-446655440000',
  });
  assert.equal(parsed.provider, 'bkash');
});

test('initiatePaymentSchema rejects missing/invalid fields', () => {
  assert.throws(() => initiatePaymentSchema.parse({ orderId: '', provider: 'bkash', idempotencyKey: 'x' }));
  assert.throws(() => initiatePaymentSchema.parse({ orderId: 'o1', provider: 'card', idempotencyKey: '550e8400-e29b-41d4-a716-446655440000' }));
});

test('paymentCallbackSchema requires server-verifiable fields', () => {
  const parsed = paymentCallbackSchema.parse({
    provider: 'nagad',
    gatewayReference: 'nagad_test_ref',
    providerPaymentId: 'pg-123',
    idempotencyKey: '550e8400-e29b-41d4-a716-446655440000',
    verificationToken: 'a'.repeat(32),
  });
  assert.equal(parsed.providerPaymentId, 'pg-123');
  assert.throws(() => paymentCallbackSchema.parse({ provider: 'nagad', gatewayReference: 'r', providerPaymentId: 'p' }));
});

test('paymentHistoryQuerySchema bounds pagination', () => {
  const parsed = paymentHistoryQuerySchema.parse({ limit: '10', offset: '5' });
  assert.deepEqual(parsed, { limit: 10, offset: 5, status: undefined });
  assert.throws(() => paymentHistoryQuerySchema.parse({ limit: 0 }));
});

test('refundPaymentSchema requires reason', () => {
  assert.throws(() => refundPaymentSchema.parse({ reason: 'no' }));
  assert.equal(refundPaymentSchema.parse({ reason: 'Buyer cancelled before dispatch' }).reason, 'Buyer cancelled before dispatch');
});
