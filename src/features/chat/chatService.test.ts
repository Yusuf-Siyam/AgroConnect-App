import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { env } from '@/config/env';
import { api } from '@/services/api';

import {
  getUnreadNotificationCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from './chatService';

const original = { get: api.get, post: api.post };
const originalApiConfigured = env.isApiConfigured;

afterEach(() => {
  api.get = original.get;
  api.post = original.post;
  (env as { isApiConfigured: boolean }).isApiConfigured = originalApiConfigured;
});

describe('chatService notification actions', () => {
  it('lists notifications through GET /api/notifications', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.get = (async (url: string, config?: unknown) => {
      assert.equal(url, '/api/notifications?limit=20&offset=0&unread=true');
      assert.equal(config, undefined);
      return { data: { items: [], total: 0, limit: 20, offset: 0 } };
    }) as typeof api.get;
    const result = await listNotifications({ limit: 20, offset: 0, unread: true });
    assert.equal(result.total, 0);
  });

  it('reads unread count through GET /api/notifications/unread-count', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.get = (async (url: string) => {
      assert.equal(url, '/api/notifications/unread-count');
      return { data: { count: 3 } };
    }) as typeof api.get;
    const result = await getUnreadNotificationCount();
    assert.equal(result.count, 3);
  });

  it('marks a notification read through POST /api/notifications/:id/read', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.post = (async (url: string) => {
      assert.equal(url, '/api/notifications/n1/read');
      return { data: { ok: true } };
    }) as typeof api.post;
    await markNotificationRead('n1');
  });

  it('marks all notifications read through POST /api/notifications/read-all', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.post = (async (url: string) => {
      assert.equal(url, '/api/notifications/read-all');
      return { data: { ok: true } };
    }) as typeof api.post;
    await markAllNotificationsRead();
  });
});
