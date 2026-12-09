import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { sortChatsByRecent, sortNotificationsByRecent } from './recentOrder';
import type { Chat, NotificationRecord } from './types';

function chat(id: string, updatedAt: string): Chat {
  return {
    id,
    type: 'buyer_farmer',
    participants: [],
    participantInfo: {},
    lastMessageAt: null,
    unreadCounts: {},
    createdAt: updatedAt,
    updatedAt,
  };
}

function notification(id: string, createdAt: string): NotificationRecord {
  return {
    id,
    userId: 'buyer',
    type: 'chat_message',
    params: { chatId: 'bf_buyer_farmer', senderName: 'farmer' },
    target: { chatId: 'bf_buyer_farmer', url: '/chat/bf_buyer_farmer' },
    readAt: null,
    createdAt,
    updatedAt: createdAt,
  };
}

describe('single-field listener ordering', () => {
  it('sorts chats by updatedAt with a stable id tie-breaker', () => {
    const sorted = sortChatsByRecent([
      chat('b', '2026-12-07T00:00:00.000Z'),
      chat('a', '2026-12-07T00:00:00.000Z'),
      chat('old', '2026-12-06T00:00:00.000Z'),
    ]);
    assert.deepEqual(sorted.map((entry) => entry.id), ['b', 'a', 'old']);
  });

  it('sorts notifications by createdAt with a stable id tie-breaker', () => {
    const sorted = sortNotificationsByRecent([
      notification('n1', '2026-12-07T00:00:00.000Z'),
      notification('n2', '2026-12-07T00:00:00.000Z'),
      notification('old', '2026-12-06T00:00:00.000Z'),
    ]);
    assert.deepEqual(sorted.map((entry) => entry.id), ['n2', 'n1', 'old']);
  });
});
