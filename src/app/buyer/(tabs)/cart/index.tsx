import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BuyerPage } from '@/components/buyer/BuyerPage';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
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
import { fontFamilies, theme } from '@/theme';
import { formatMoney, formatNumber } from '@/utils/units';

export default function CartScreen() {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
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

  const summary = (
    <Card className="gap-4 p-5">
      <AppText style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 18, lineHeight: 28, color: theme.colors.neel }}>
        {t('buyer.checkout.orderSummary')}
      </AppText>
      <View className="flex-row items-center justify-between gap-3">
        <AppText variant="caption">{t('buyer.orders.itemCount', { count: items.length })}</AppText>
        <AppText style={{ fontFamily: fontFamilies.anek.bold, fontSize: 24, lineHeight: 34, color: theme.colors.neel, fontVariant: ['tabular-nums'] }}>
          {formatMoney(total, locale, t('common.currency'))}
        </AppText>
      </View>
      <Button
        label={t('buyer.cart.checkoutAction')}
        disabled={hasUnavailable || items.length === 0}
        onPress={() => router.push('/buyer/checkout')}
      />
      <Button
        label={t('buyer.cart.clearAction')}
        variant="outline"
        loading={clear.isPending}
        onPress={() => setClearOpen(true)}
      />
      {hasUnavailable ? <AppText variant="error">{t('error.cartItemUnavailable')}</AppText> : null}
    </Card>
  );

  return (
    <BuyerPage title={t('buyer.cart.title')} subtitle={t('buyer.cart.subtitle')} footer={!isDesktop && items.length > 0 ? (
      <View className="border-t border-line bg-surface/95 px-4 pt-3" style={{ paddingBottom: Math.max(insets.bottom, 10) + 84 }}>
        <View className="mx-auto w-full max-w-6xl gap-2">
          <View className="flex-row items-center justify-between gap-3">
            <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 14, lineHeight: 22, color: theme.colors.muted }}>{t('buyer.checkout.total')}</AppText>
            <AppText style={{ fontFamily: fontFamilies.anek.bold, fontSize: 24, lineHeight: 34, color: theme.colors.neel, fontVariant: ['tabular-nums'] }}>{formatMoney(total, locale, t('common.currency'))}</AppText>
          </View>
          <Button label={t('buyer.cart.checkoutAction')} disabled={hasUnavailable || items.length === 0} onPress={() => router.push('/buyer/checkout')} />
        </View>
      </View>
    ) : undefined}>
      {items.length === 0 ? (
        <StateView state="empty" title={t('buyer.cart.emptyTitle')} message={t('buyer.cart.emptyMessage')} />
      ) : (
        <View className={isDesktop ? 'flex-row items-start gap-4' : 'gap-4'}>
          <View className={isDesktop ? 'min-w-0 flex-1 gap-4' : 'gap-4'}>
            {actionError ? <AppText variant="error">{t(buyerApiErrorKey((actionError as { code?: string }).code))}</AppText> : null}
            {groups.map((group) => (
              <Card key={group.sellerId} className="gap-4 p-5">
                <AppText variant="label">
                  {t('buyer.cart.groupTitle', { farmer: farmerNames.get(group.sellerId) ?? group.sellerId })}
                </AppText>
                {group.items.map((item: CartItem) => (
                  <View key={item.productId} className="gap-3 border-b border-line pb-4 last:border-b-0 last:pb-0">
                    <View className="flex-row items-start justify-between gap-3">
                      <View className="flex-1 gap-1">
                        <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 16, lineHeight: 24, color: theme.colors.neel }}>
                          {locale === 'bn' ? item.name.bn : item.name.en}
                        </AppText>
                        <AppText variant="caption">
                          {formatMoney(item.unitPrice, locale, t('common.currency'))} / {t(`unit.${item.unit}` as never)}
                        </AppText>
                        <AppText variant="caption">{t('common.minOrderQty')}: {formatNumber(item.minOrderQty, locale)}</AppText>
                        {item.priceSource === 'emergency' && item.discountPercent ? (
                          <AppText variant="caption" style={{ color: theme.colors.primaryDark }}>
                            {t('buyer.deals.discount', { value: item.discountPercent })}
                          </AppText>
                        ) : null}
                        {!item.available ? <AppText variant="error">{t('error.cartItemUnavailable')}</AppText> : null}
                      </View>
                      <AppText style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 20, lineHeight: 30, color: theme.colors.neel, fontVariant: ['tabular-nums'] }}>
                        {formatMoney(item.lineTotal, locale, t('common.currency'))}
                      </AppText>
                    </View>
                    <View className="flex-row flex-wrap items-center gap-3">
                      <QuantityStepper
                        value={item.quantity}
                        min={item.minOrderQty}
                        max={Math.max(item.minOrderQty, item.stock)}
                        disabled={updatingId === item.productId}
                        onChange={(quantity) => update.mutate({ productId: item.productId, quantity })}
                      />
                      <View className="min-w-[120px]">
                        <Button
                          label={t('buyer.cart.removeAction')}
                          variant="outline"
                          loading={removingId === item.productId}
                          onPress={() => setRemoveId(item.productId)}
                        />
                      </View>
                    </View>
                  </View>
                ))}
              </Card>
            ))}
          </View>
          {isDesktop ? <View className="w-[340px]">{summary}</View> : null}
        </View>
      )}
      <ConfirmDialog
        visible={removeId !== null}
        title={t('buyer.cart.removeConfirmTitle')}
        message={t('buyer.cart.removeConfirmMessage')}
        confirmLabel={t('common.remove')}
        loading={remove.isPending}
        onConfirm={() => { if (removeId) remove.mutate(removeId); }}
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
