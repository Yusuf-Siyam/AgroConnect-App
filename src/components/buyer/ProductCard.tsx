import { router } from 'expo-router';

import { LotCard } from '@/components/product/LotCard';
import type { Product } from '@/features/farmer/types';

export function ProductCard({ product }: { product: Product }) {
  return (
    <LotCard
      product={product}
      onPress={() => router.push({ pathname: '/buyer/product/[id]', params: { id: product.id } })}
      showEmergencyTimer={Boolean(product.emergency)}
    />
  );
}
