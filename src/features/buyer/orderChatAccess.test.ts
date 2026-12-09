import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { buyerFarmerChatTargetForOrder } from './orderChatAccess';

describe('buyer order farmer chat entry', () => {
  it('targets the order seller for a buyer-farmer conversation', () => {
    assert.deepEqual(buyerFarmerChatTargetForOrder(['farmer-1', 'farmer-2']), {
      type: 'buyer_farmer',
      farmerId: 'farmer-1',
    });
  });

  it('trims the seller id before starting the deterministic chat', () => {
    assert.deepEqual(buyerFarmerChatTargetForOrder(['  farmer-1  ']), {
      type: 'buyer_farmer',
      farmerId: 'farmer-1',
    });
  });

  it('offers no entry for legacy orders without a seller', () => {
    assert.equal(buyerFarmerChatTargetForOrder([]), null);
    assert.equal(buyerFarmerChatTargetForOrder(null), null);
    assert.equal(buyerFarmerChatTargetForOrder(['  ']), null);
    assert.equal(buyerFarmerChatTargetForOrder([42 as unknown as string]), null);
  });
});
