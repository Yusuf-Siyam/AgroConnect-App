import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { api } from '@/services/api';

import { getGroupPurchase, joinGroupPurchase, leaveGroupPurchase, listGroupPurchases } from './groupService';

const group = {
  id: 'g1',
  creatorId: 'f1',
  farmerId: 'f1',
  productId: 'p1',
  unit: 'kg',
  targetQuantity: 20,
  quantityPerParticipant: 10,
  discountPercent: 10,
  maxParticipants: 5,
  deadline: '2026-12-01T00:00:00.000Z',
  status: 'open',
  participantCount: 1,
  committedQuantity: 10,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const original = { get: api.get, post: api.post };

afterEach(() => {
  api.get = original.get;
  api.post = original.post;
});

describe('buyer groupService', () => {
  it('lists groups from GET /api/group-purchases', async () => {
    api.get = (async (url: string, config?: unknown) => {
      assert.equal(url, '/api/group-purchases');
      assert.deepEqual(config, { params: { status: 'open', limit: 20, offset: 0 } });
      return { data: { items: [group], total: 1, limit: 20, offset: 0 } };
    }) as typeof api.get;
    const result = await listGroupPurchases({ status: 'open', limit: 20, offset: 0 });
    assert.equal(result.items[0]?.id, 'g1');
  });

  it('gets a group from GET /api/group-purchases/:groupId', async () => {
    api.get = (async (url: string) => {
      assert.equal(url, '/api/group-purchases/g1');
      return { data: group };
    }) as typeof api.get;
    const result = await getGroupPurchase('g1');
    assert.equal(result.status, 'open');
  });

  it('joins a group through POST /api/group-purchases/:groupId/join', async () => {
    api.post = (async (url: string, body: unknown) => {
      assert.equal(url, '/api/group-purchases/g1/join');
      assert.deepEqual(body, { quantity: 10 });
      return {
        data: {
          group: { ...group, myParticipant: { groupId: 'g1', buyerId: 'b1', quantity: 10, joinedAt: '2026-01-01T00:00:00.000Z', status: 'joined' } },
          participant: { groupId: 'g1', buyerId: 'b1', quantity: 10, joinedAt: '2026-01-01T00:00:00.000Z', status: 'joined' },
        },
      };
    }) as typeof api.post;
    const result = await joinGroupPurchase('g1', 10);
    assert.equal(result.participant.status, 'joined');
  });

  it('leaves a group through POST /api/group-purchases/:groupId/leave', async () => {
    api.post = (async (url: string, body: unknown) => {
      assert.equal(url, '/api/group-purchases/g1/leave');
      assert.deepEqual(body, {});
      return { data: { ...group, participantCount: 0, committedQuantity: 0 } };
    }) as typeof api.post;
    const result = await leaveGroupPurchase('g1');
    assert.equal(result.participantCount, 0);
  });
});
