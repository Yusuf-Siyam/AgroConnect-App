import type { CreateChatInput } from '../chat/types';

/**
 * Every order with a farmer can open the deterministic bf_{buyer}_{farmer}
 * thread, regardless of status. Legacy orders without a seller have no target.
 */
export function buyerFarmerChatTargetForOrder(
  sellerIds: readonly string[] | null | undefined,
): CreateChatInput | null {
  const farmerId = sellerIds?.find((id) => typeof id === 'string' && id.trim().length > 0)?.trim();
  return farmerId ? { type: 'buyer_farmer', farmerId } : null;
}
