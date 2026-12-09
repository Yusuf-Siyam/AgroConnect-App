import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import type { Chat } from './types';
import { totalUnreadChatCount } from './unreadChatCount';

function chat(id: string, unreadCounts: Record<string, number>, type: Chat['type'] = 'buyer_farmer'): Chat {
  return {
    id,
    type,
    participants: [],
    participantInfo: {},
    lastMessageAt: null,
    unreadCounts,
    createdAt: '2026-12-07T00:00:00.000Z',
    updatedAt: '2026-12-07T00:00:00.000Z',
  };
}

describe('header unread chat count', () => {
  it('sums only the signed-in user unread counts', () => {
    const chats = [
      chat('bf_buyer_farmer', { buyer: 1, farmer: 0 }),
      chat('bt_order', { buyer: 2, transporter: 0 }),
      chat('other', { someoneElse: 7 }),
    ];
    assert.equal(totalUnreadChatCount(chats, 'buyer'), 3);
  });

  it('uses the support pseudonym for an admin badge', () => {
    const chats = [
      chat('support_buyer', { buyer: 2, support: 4 }, 'support'),
      chat('bf_buyer_farmer', { admin: 9 }),
    ];
    assert.equal(totalUnreadChatCount(chats, 'admin-1', 'admin'), 4);
  });

  it('returns zero without a signed-in user', () => {
    assert.equal(totalUnreadChatCount([chat('bf_x_y', { x: 3 })], ''), 0);
  });
});
