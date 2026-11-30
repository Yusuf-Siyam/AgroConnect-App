import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseNotificationRecord } from './notificationParser';

const base = {
  userId: 'buyer-1',
  type: 'chat_message',
  createdAt: '2026-11-30T04:00:00.000Z',
  updatedAt: '2026-11-30T04:00:00.000Z',
};

describe('realtime notification parser parity', () => {
  it('keeps chat params and chat target', () => {
    const record = parseNotificationRecord('n1', {
      ...base,
      params: { chatId: 'c1', senderName: 'Farmer Rahim' },
      target: { chatId: 'c1', url: '/chat/c1' },
    });
    assert.deepEqual(record.params, { chatId: 'c1', senderName: 'Farmer Rahim' });
    assert.deepEqual(record.target, { chatId: 'c1', url: '/chat/c1' });
  });

  it('keeps emergency listing params and product target', () => {
    const record = parseNotificationRecord('n2', {
      ...base,
      type: 'emergency_listing_created',
      params: { listingId: 'l1', productId: 'p1' },
      target: { productId: 'p1', url: '/buyer/product/p1' },
    });
    assert.deepEqual(record.params, { listingId: 'l1', productId: 'p1' });
    assert.deepEqual(record.target, { productId: 'p1', url: '/buyer/product/p1' });
  });

  it('keeps group params and product target', () => {
    const record = parseNotificationRecord('n3', {
      ...base,
      type: 'group_successful',
      params: { groupId: 'g1', productId: 'p1' },
      target: { productId: 'p1', url: '/buyer/groups/g1' },
    });
    assert.deepEqual(record.params, { groupId: 'g1', productId: 'p1' });
    assert.equal(record.target.url, '/buyer/groups/g1');
  });

  it('falls back to order params and target without leaking extra fields', () => {
    const record = parseNotificationRecord('n4', {
      ...base,
      type: 'order_delivered',
      params: { orderId: 'o1', deliveryCode: '123456', text: 'secret' },
      target: { orderId: 'o1', url: '/buyer/orders/o1', deliveryCode: '123456' },
    });
    assert.deepEqual(record.params, { orderId: 'o1' });
    assert.deepEqual(record.target, { orderId: 'o1', url: '/buyer/orders/o1' });
  });

  it('reads Firestore timestamps through toDate', () => {
    const record = parseNotificationRecord('n5', {
      ...base,
      readAt: { toDate: () => new Date('2026-11-30T05:00:00.000Z') },
    });
    assert.equal(record.readAt, '2026-11-30T05:00:00.000Z');
  });
});
