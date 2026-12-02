import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import { env } from '@/config/env';
import { api } from '@/services/api';

import { createReview, getReviewEligibility, listReviews } from './reviewService';

const review = {
  id: 'r1',
  productId: 'p1',
  buyerId: 'b1',
  sellerId: 'f1',
  rating: 5,
  text: 'Good',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const original = { get: api.get, post: api.post };
const originalApiConfigured = env.isApiConfigured;

afterEach(() => {
  api.get = original.get;
  api.post = original.post;
  (env as { isApiConfigured: boolean }).isApiConfigured = originalApiConfigured;
});

describe('buyer reviewService', () => {
  it('checks eligibility through GET /api/reviews/eligibility/:productId', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.get = (async (url: string) => {
      assert.equal(url, '/api/reviews/eligibility/p1');
      return { data: { eligible: true, hasReviewed: false } };
    }) as typeof api.get;
    const result = await getReviewEligibility('p1');
    assert.equal(result.eligible, true);
  });

  it('lists reviews through GET /api/reviews', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.get = (async (url: string, config?: unknown) => {
      assert.equal(url, '/api/reviews');
      assert.deepEqual(config, { params: { productId: 'p1', limit: 20, offset: 0 } });
      return { data: { items: [review], total: 1, limit: 20, offset: 0 } };
    }) as typeof api.get;
    const result = await listReviews('p1', 20, 0);
    assert.equal(result.items[0]?.id, 'r1');
  });

  it('creates a review through POST /api/reviews', async () => {
    (env as { isApiConfigured: boolean }).isApiConfigured = true;
    api.post = (async (url: string, body: unknown) => {
      assert.equal(url, '/api/reviews');
      assert.deepEqual(body, { productId: 'p1', rating: 5, text: 'Good' });
      return { data: review };
    }) as typeof api.post;
    const result = await createReview({ productId: 'p1', rating: 5, text: 'Good' });
    assert.equal(result.rating, 5);
  });
});
