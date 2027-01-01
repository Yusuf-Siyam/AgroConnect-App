import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View, useWindowDimensions } from 'react-native';

import { BuyerPage } from '@/components/buyer/BuyerPage';
import { Skeleton } from '@/components/common/Skeleton';
import { StateView } from '@/components/common/StateView';
import { LotCard } from '@/components/product/LotCard';
import { buyerApiErrorKey } from '@/features/buyer/errorMessages';
import { listEmergencyDeals } from '@/features/buyer/emergencyService';
import { useTranslation } from '@/i18n';
import type { Product } from '@/features/farmer/types';

export default function BuyerDealsScreen() {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const deals = useQuery({ queryKey: ['buyer', 'emergency-deals'], queryFn: listEmergencyDeals });

  return (
    <BuyerPage title={t('buyer.deals.title')} subtitle={t('buyer.deals.subtitle')}>
      {deals.isPending ? (
        <View className="flex-row flex-wrap gap-3">
          <Skeleton height={280} width={isDesktop ? '23%' : '48%'} />
          <Skeleton height={280} width={isDesktop ? '23%' : '48%'} />
          <Skeleton height={280} width={isDesktop ? '23%' : '48%'} />
          <Skeleton height={280} width={isDesktop ? '23%' : '48%'} />
        </View>
      ) : null}
      {deals.isError ? (
        <StateView
          state="error"
          message={t(buyerApiErrorKey((deals.error as { code?: string }).code))}
          onRetry={() => void deals.refetch()}
        />
      ) : null}
      {!deals.isPending && !deals.isError && (deals.data?.length ?? 0) === 0 ? (
        <StateView state="empty" title={t('buyer.deals.emptyTitle')} message={t('buyer.deals.emptyMessage')} />
      ) : null}

      <View className="flex-row flex-wrap gap-3">
        {(deals.data ?? []).map((deal) => {
          const product: Product = {
            id: deal.productId,
            sellerId: deal.farmerId,
            name: deal.productName,
            category: 'other',
            description: { bn: '', en: '' },
            price: deal.originalPrice,
            unit: deal.unit,
            stock: deal.availableQty,
            minOrderQty: 1,
            lowStockThreshold: 0,
            harvestDate: '',
            status: 'active',
            images: deal.productImages ?? [],
            harvestInfo: { district: deal.district ?? '', variety: '' },
            deleted: false,
            emergency: {
              id: deal.id,
              discountPercent: deal.discountPercent,
              discountedPrice: deal.discountedPrice,
              expiresAt: deal.expiresAt,
              availableQty: deal.availableQty,
            },
            createdAt: deal.createdAt,
            updatedAt: deal.updatedAt,
          };
          return (
            <LotCard
              key={deal.id}
              product={product}
              onPress={() => router.push({ pathname: '/buyer/product/[id]', params: { id: deal.productId } })}
              showEmergencyTimer
            />
          );
        })}
      </View>
    </BuyerPage>
  );
}
