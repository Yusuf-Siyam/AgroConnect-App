import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import { useState } from 'react';
import { View } from 'react-native';

import { BuyerPage } from '@/components/buyer/BuyerPage';
import { AppText } from '@/components/common/AppText';
import { AutoSuggestField } from '@/components/common/AutoSuggestField';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { StateView } from '@/components/common/StateView';
import { TextField } from '@/components/common/TextField';
import { BANGLADESH_DISTRICT_SUGGESTIONS } from '@/constants/agroSuggestions';
import { validationKey } from '@/features/authentication/errorMessages';
import { getCart } from '@/features/buyer/cartService';
import { buyerApiErrorKey } from '@/features/buyer/errorMessages';
import { getFarmerProfile } from '@/features/buyer/marketplaceService';
import { createOrderCheckout } from '@/features/buyer/orderService';
import { checkoutSchema, type CheckoutValues } from '@/features/buyer/schemas';
import { useTranslation } from '@/i18n';
import { formatMoney } from '@/utils/units';

export default function CheckoutScreen() {
  const { t, locale } = useTranslation();
  const queryClient = useQueryClient();
  const [checkoutId] = useState(Crypto.randomUUID);
  const cart = useQuery({ queryKey: ['buyer', 'cart'], queryFn: getCart });
  const items = cart.data?.items ?? [];

  const sellerIds = [...new Set(items.map((item) => item.sellerId))];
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

  const { control, handleSubmit } = useForm<CheckoutValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: { addressLine: '', district: '', phoneNumber: '' },
  });

  const placeOrder = useMutation({
    mutationFn: createOrderCheckout,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['buyer', 'cart'] }),
        queryClient.invalidateQueries({ queryKey: ['buyer', 'orders'] }),
      ]);
      router.replace('/buyer/orders');
    },
  });

  const groups = sellerIds.map((sellerId) => {
    const groupItems = items.filter((item) => item.sellerId === sellerId);
    return {
      sellerId,
      items: groupItems,
      subtotal: groupItems.reduce((sum, item) => sum + item.lineTotal, 0),
    };
  });
  const total = items.reduce((sum, item) => sum + item.lineTotal, 0);
  const hasUnavailableItem = items.some((item) => !item.available);
  const cannotPlaceOrder = groups.length === 0 || hasUnavailableItem;

  if (cart.isPending) {
    return (
      <BuyerPage title={t('buyer.checkout.title')}>
        <StateView state="loading" />
      </BuyerPage>
    );
  }
  if (cart.isError || !cart.data) {
    return (
      <BuyerPage title={t('buyer.checkout.title')}>
        <StateView
          state="error"
          message={t(buyerApiErrorKey((cart.error as { code?: string }).code))}
          onRetry={() => void cart.refetch()}
        />
      </BuyerPage>
    );
  }

  const field = (name: keyof CheckoutValues, label: string) => (
    <Controller
      control={control}
      name={name}
      render={({ field: input, fieldState }) => (
        <TextField
          label={label}
          value={input.value}
          onChangeText={input.onChange}
          onBlur={input.onBlur}
          error={fieldState.error ? t(validationKey(fieldState.error.message)) : undefined}
          multiline={name === 'addressLine'}
        />
      )}
    />
  );

  return (
    <BuyerPage title={t('buyer.checkout.title')}>
      <View className="gap-4">
        <Card className="gap-3">
          <AppText variant="label">{t('buyer.checkout.deliveryAddress')}</AppText>
          {field('addressLine', t('buyer.checkout.addressLine'))}
          <Controller
            control={control}
            name="district"
            render={({ field: input, fieldState }) => (
              <AutoSuggestField
                label={t('buyer.checkout.district')}
                value={input.value}
                onChangeText={input.onChange}
                onBlur={input.onBlur}
                items={BANGLADESH_DISTRICT_SUGGESTIONS}
                valueField="en"
                error={fieldState.error ? t(validationKey(fieldState.error.message)) : undefined}
              />
            )}
          />
          {field('phoneNumber', t('buyer.checkout.phone'))}
        </Card>

        <Card className="gap-3">
          <AppText variant="label">{t('buyer.checkout.orderSummary')}</AppText>
          <AppText variant="caption">{t('buyer.checkout.groupByFarmer')}</AppText>
          {groups.length === 0 ? (
            <StateView
              state="empty"
              title={t('buyer.cart.emptyTitle')}
              message={t('buyer.cart.emptyMessage')}
            />
          ) : null}
          {groups.map((group) => (
            <View key={group.sellerId} className="gap-2 border-b border-line pb-3">
              <AppText variant="label">
                {t('buyer.cart.groupTitle', {
                  farmer: farmerNames.get(group.sellerId) ?? group.sellerId,
                })}
              </AppText>
              {group.items.map((item) => (
                <AppText key={item.productId} variant="caption">
                  {locale === 'bn' ? item.name.bn : item.name.en} × {item.quantity} —{' '}
                  {formatMoney(item.lineTotal, locale, t('common.currency'))}
                </AppText>
              ))}
              <AppText>
                {t('buyer.checkout.total')}: {formatMoney(group.subtotal, locale, t('common.currency'))}
              </AppText>
            </View>
          ))}
          <AppText variant="label">
            {t('buyer.checkout.total')}: {formatMoney(total, locale, t('common.currency'))}
          </AppText>
        </Card>

        <Button
          label={t('buyer.checkout.placeOrder')}
          loading={placeOrder.isPending}
          disabled={cannotPlaceOrder}
          onPress={handleSubmit((values) => {
            placeOrder.mutate({ checkoutId, deliveryAddress: values });
          })}
        />
        {placeOrder.isError ? (
          <AppText variant="error">
            {t(buyerApiErrorKey((placeOrder.error as { code?: string }).code))}
          </AppText>
        ) : null}
        {hasUnavailableItem ? (
          <AppText variant="caption">{t('buyer.checkout.unavailableHint')}</AppText>
        ) : null}
      </View>
    </BuyerPage>
  );
}
