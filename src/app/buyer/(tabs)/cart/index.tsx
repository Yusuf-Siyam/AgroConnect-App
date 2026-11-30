import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { BuyerPage } from '@/components/buyer/BuyerPage';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PriceTag } from '@/components/common/PriceTag';
import { QuantityStepper } from '@/components/common/QuantityStepper';
import { StateView } from '@/components/common/StateView';
import {
  clearCart,
  getCart,
  removeCartItem,
  updateCartItem,
} from '@/features/buyer/cartService';
import { buyerApiErrorKey } from '@/features/buyer/errorMessages';
import { getFarmerProfile } from '@/features/buyer/marketplaceService';
import type { CartItem } from '@/features/buyer/types';
import { useTranslation } from '@/i18n';
import { formatMoney } from '@/utils/units';

export default function CartScreen() {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const cart = useQuery({ queryKey: ['buyer', 'cart'], queryFn: getCart });

  const sellerIds = [...new Set((cart.data?.items ?? []).map((item) => item.sellerId))];
  const farmerProfiles = useQueries({
    queries: sellerIds.map((sellerId) => ({
      queryKey: ['buyer', 'farmer', sellerId],
      queryFn: () => getFarmerProfile(sellerId),
    })),
  });
  const farmerNames = new Map(
    sellerIds.map((sellerId, index) => [
      sellerId,
      farmerProfiles[index]?.data?.displayName ?? sellerId,
    ]),
  );

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['buyer', 'cart'] });
  };
  const update = useMutation({
    mutationFn: ({ productId, quantity }: { productId: string; quantity: number }) =>
      updateCartItem(productId, quantity),
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: removeCartItem,
    onSuccess: async () => {
      setRemoveId(null);
      await invalidate();
    },
  });
  const clear = useMutation({
    mutationFn: clearCart,
    onSuccess: async () => {
      setClearOpen(false);
      await invalidate();
    },
  });
  const updatingId = update.isPending ? update.variables?.productId : undefined;
  const removingId = remove.isPending ? remove.variables : undefined;

  if (cart.isPending) {
    return (
      <BuyerPage title={t('buyer.cart.title')}>
        <StateView state="loading" />
      </BuyerPage>
    );
  }
  if (cart.isError || !cart.data) {
    return (
      <BuyerPage title={t('buyer.cart.title')}>
        <StateView
          state="error"
          message={t(buyerApiErrorKey((cart.error as { code?: string }).code))}
          onRetry={() => void cart.refetch()}
        />
      </BuyerPage>
    );
  }

  const items = cart.data.items;
  const groups = sellerIds.map((sellerId) => ({
    sellerId,
    items: items.filter((item) => item.sellerId === sellerId),
  }));
  const total = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const hasUnavailable = items.some((item) => !item.available);
  const actionError = update.error ?? remove.error ?? clear.error;

  return (
    <BuyerPage title={t('buyer.cart.title')} subtitle={t('buyer.cart.subtitle')}>
      {items.length === 0 ? (
        <StateView
          state="empty"
          title={t('buyer.cart.emptyTitle')}
          message={t('buyer.cart.emptyMessage')}
        />
      ) : (
        <View className="gap-4">
          {actionError ? (
            <AppText variant="error">
              {t(buyerApiErrorKey((actionError as { code?: string }).code))}
            </AppText>
          ) : null}
          {hasUnavailable ? (
            <AppText variant="error">{t('error.cartItemUnavailable')}</AppText>
          ) : null}

          {groups.map((group) => (
            <Card key={group.sellerId} className="gap-3">
              <AppText variant="label">
                {t('buyer.cart.groupTitle', { farmer: farmerNames.get(group.sellerId) ?? group.sellerId })}
              </AppText>
              {group.items.map((item: CartItem) => (
                <View key={item.productId} className="gap-2 border-b border-line pb-3">
                  <View className="flex-row gap-3">
                    <View className="h-14 w-14 items-center justify-center rounded-xl border border-line bg-canvas">
                      <AppText variant="caption">{t('common.noImage')}</AppText>
                    </View>
                    <View className="flex-1 gap-1">
                      <AppText className="font-semibold">
                        {locale === 'bn' ? item.name.bn : item.name.en}
                      </AppText>
                      <PriceTag
                        amount={item.unitPrice}
                        unit={item.unit}
                        variant="caption"
                        className="text-muted"
                      />
                      {item.priceSource === 'emergency' && item.discountPercent ? (
                        <AppText variant="caption">
                          {t('buyer.deals.discount', { value: item.discountPercent })}
                        </AppText>
                      ) : null}
                    </View>
                  </View>
                  <View className="flex-row items-center gap-3">
                    <QuantityStepper
                      value={item.quantity}
                      min={item.minOrderQty}
                      max={Math.max(item.minOrderQty, item.stock)}
                      disabled={updatingId === item.productId}
                      onChange={(quantity) => update.mutate({ productId: item.productId, quantity })}
                    />
                    <Button
                      label={t('buyer.cart.removeAction')}
                      variant="danger"
                      loading={removingId === item.productId}
                      onPress={() => setRemoveId(item.productId)}
                    />
                  </View>
                  <AppText variant="caption">
                    {t('buyer.cart.lineTotal', {
                      amount: formatMoney(item.lineTotal, locale, t('common.currency')),
                    })}
                  </AppText>
                  {!item.available ? (
                    <AppText variant="error">{t('error.cartItemUnavailable')}</AppText>
                  ) : null}
                </View>
              ))}
            </Card>
          ))}

          <Card className="gap-3">
            <AppText variant="label">
              {t('buyer.checkout.total')}: {formatMoney(total, locale, t('common.currency'))}
            </AppText>
            <Button
              label={t('buyer.cart.checkoutAction')}
              disabled={hasUnavailable}
              onPress={() => router.push('/buyer/checkout')}
            />
            <Button
              label={t('buyer.cart.clearAction')}
              variant="outline"
              loading={clear.isPending}
              onPress={() => setClearOpen(true)}
            />
          </Card>
        </View>
      )}
      <ConfirmDialog
        visible={removeId !== null}
        title={t('buyer.cart.removeConfirmTitle')}
        message={t('buyer.cart.removeConfirmMessage')}
        confirmLabel={t('common.remove')}
        loading={remove.isPending}
        onConfirm={() => {
          if (removeId) remove.mutate(removeId);
        }}
        onCancel={() => setRemoveId(null)}
      />
      <ConfirmDialog
        visible={clearOpen}
        title={t('buyer.cart.clearConfirmTitle')}
        message={t('buyer.cart.clearConfirmMessage')}
        confirmLabel={t('buyer.cart.clearAction')}
        loading={clear.isPending}
        onConfirm={() => clear.mutate()}
        onCancel={() => setClearOpen(false)}
      />
    </BuyerPage>
  );
}
