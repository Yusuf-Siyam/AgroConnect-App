import { useQuery } from '@tanstack/react-query';

import { getBuyerDelivery } from '@/features/transporter/deliveryService';

/** Foreground polling only; one shared query key keeps detail and card in sync. */
export const DELIVERY_POLL_MS = 15_000;

export function useBuyerDelivery(orderId: string) {
  return useQuery({
    queryKey: ['buyer', 'delivery', orderId],
    queryFn: () => getBuyerDelivery(orderId),
    enabled: Boolean(orderId),
    refetchInterval: (query) => (query.state.status === 'error' ? false : DELIVERY_POLL_MS),
  });
}
