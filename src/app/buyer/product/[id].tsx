import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BuyerPage } from '@/components/buyer/BuyerPage';
import { ReputationBadge } from '@/components/buyer/ReputationBadge';
import { ReviewSection } from '@/components/buyer/ReviewSection';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DealTimer } from '@/components/common/DealTimer';
import { QuantityStepper } from '@/components/common/QuantityStepper';
import { StateView } from '@/components/common/StateView';
import { addToCart } from '@/features/buyer/cartService';
import { buyerApiErrorKey } from '@/features/buyer/errorMessages';
import { getMarketplaceProduct } from '@/features/buyer/marketplaceService';
import { isWishlistSaved, wishlistKeys } from '@/features/buyer/wishlistKeys';
import {
  addToWishlist,
  listWishlist,
  removeFromWishlist,
} from '@/features/buyer/wishlistService';
import type { TranslationKey } from '@/i18n';
import { useTranslation } from '@/i18n';
import { cropBands, fontFamilies, theme } from '@/theme';
import { formatDateTime, formatMoney, formatNumber } from '@/utils/units';

function bandForCategory(category: string): string {
  const c = category.toLowerCase();
  if (/(grain|rice|wheat|corn|maize|paddy|dal|lentil)/.test(c)) return cropBands.grain;
  if (/(vegetable|veg|potato|tomato|brinjal|eggplant|gourd|leaf|spinach)/.test(c)) return cropBands.vegetable;
  if (/(fruit|mango|banana|jackfruit|guava|apple)/.test(c)) return cropBands.fruit;
  if (/(spice|chili|pepper|turmeric|ginger|garlic|onion)/.test(c)) return cropBands.spice;
  if (/(fish|shrimp|prawn)/.test(c)) return cropBands.fish;
  return cropBands.other;
}

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, locale } = useTranslation();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const [quantityInput, setQuantityInput] = useState('');
  const [actionMessage, setActionMessage] = useState<TranslationKey | null>(null);
  const [wishlistRemoveOpen, setWishlistRemoveOpen] = useState(false);

  const product = useQuery({
    queryKey: ['buyer', 'product', id],
    queryFn: () => getMarketplaceProduct(id),
    enabled: Boolean(id),
  });
  const wishlist = useQuery({
    queryKey: wishlistKeys.summary,
    queryFn: () => listWishlist(100, 0),
  });

  const cartMutation = useMutation({
    mutationFn: ({ productId, quantity }: { productId: string; quantity: number }) =>
      addToCart(productId, quantity),
    onSuccess: async () => {
      setActionMessage('buyer.product.addedToCart');
      await queryClient.invalidateQueries({ queryKey: ['buyer', 'cart'] });
    },
  });
  const wishlistMutation = useMutation({
    mutationFn: ({
      productId,
      saved,
    }: {
      productId: string;
      saved: boolean;
    }) => (saved ? removeFromWishlist(productId) : addToWishlist(productId)),
    onSuccess: async (_data, variables) => {
      setActionMessage(
        variables.saved ? 'buyer.product.removedFromWishlist' : 'buyer.product.addedToWishlist',
      );
      setWishlistRemoveOpen(false);
      await queryClient.invalidateQueries({ queryKey: wishlistKeys.all });
    },
  });

  if (product.isPending) {
    return (
      <BuyerPage title={t('buyer.product.title')}>
        <StateView state="loading" />
      </BuyerPage>
    );
  }

  if (product.isError || !product.data) {
    return (
      <BuyerPage title={t('buyer.product.title')}>
        <StateView
          state="error"
          message={t(buyerApiErrorKey((product.error as { code?: string }).code))}
          onRetry={() => void product.refetch()}
        />
      </BuyerPage>
    );
  }

  const item = product.data;
  const rating = item.ratingSummary ?? { average: 0, count: 0 };
  const name = locale === 'bn' ? item.name.bn : item.name.en;
  const description = locale === 'bn' ? item.description.bn : item.description.en;
  const maxQuantity = Math.max(item.minOrderQty, item.stock);
  const parsedQuantity = Number(quantityInput);
  const quantity = Number.isFinite(parsedQuantity)
    ? Math.min(Math.max(parsedQuantity, item.minOrderQty), maxQuantity)
    : item.minOrderQty;
  const saved = isWishlistSaved(wishlist.data, item.id);
  const actionError = cartMutation.error ?? wishlistMutation.error;
  const band = bandForCategory(item.category);
  const displayPrice = item.emergency?.discountedPrice ?? item.price;

  const actionBar = (
    <View
      className="border-t border-line bg-surface/95 px-4 pt-3"
      style={{ paddingBottom: isDesktop ? 12 : Math.max(insets.bottom, 10) + 84 }}
    >
      <View className="mx-auto w-full max-w-6xl gap-3">
        <View className="flex-row flex-wrap items-center gap-3">
          <View className="gap-1">
            <QuantityStepper
              value={quantity}
              min={item.minOrderQty}
              max={maxQuantity}
              onChange={(next) => setQuantityInput(String(next))}
              disabled={cartMutation.isPending}
            />
            <AppText variant="caption">
              {t('common.minOrderQty')}: {formatNumber(item.minOrderQty, locale)}
            </AppText>
          </View>
          <View className="min-w-[160px] flex-1">
            <Button
              label={t('buyer.product.addToCart')}
              loading={cartMutation.isPending}
              onPress={() => cartMutation.mutate({ productId: item.id, quantity })}
            />
          </View>
          <View className="min-w-[160px] flex-1">
            <Button
              label={saved ? t('buyer.product.removeFromWishlist') : t('buyer.product.addToWishlist')}
              variant="outline"
              loading={wishlistMutation.isPending}
              onPress={() =>
                saved ? setWishlistRemoveOpen(true) : wishlistMutation.mutate({ productId: item.id, saved })
              }
            />
          </View>
        </View>
        {actionError ? (
          <AppText variant="error">
            {t(buyerApiErrorKey((actionError as { code?: string }).code))}
          </AppText>
        ) : null}
        {actionMessage ? <AppText>{t(actionMessage)}</AppText> : null}
      </View>
    </View>
  );

  return (
    <BuyerPage title={name} subtitle={t('buyer.product.title')} footer={actionBar}>
      <View className="gap-5">
        <View className={isDesktop ? 'flex-row items-start gap-5' : 'gap-5'}>
          <View className={isDesktop ? 'min-w-0 flex-1' : ''}>
            <View className="overflow-hidden rounded-card border border-line bg-surface-muted">
              {item.images.length > 0 ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View className="flex-row">
                    {item.images.map((image, index) => (
                      <View key={image} style={{ width: isDesktop ? 520 : 320, height: isDesktop ? 420 : 300, borderRightWidth: index < item.images.length - 1 ? 1 : 0, borderRightColor: theme.colors.line }}>
                        <Image
                          source={{ uri: image }}
                          style={{ width: '100%', height: '100%' }}
                          resizeMode="cover"
                          accessibilityLabel={name}
                        />
                      </View>
                    ))}
                  </View>
                </ScrollView>
              ) : (
                <View className="h-72 items-center justify-center">
                  <AppText variant="caption">{t('common.noImage')}</AppText>
                </View>
              )}
              <View style={{ height: 5, backgroundColor: band }} />
            </View>
          </View>

          <View className={isDesktop ? 'w-[420px] gap-4' : 'gap-4'}>
            <Card className="gap-4 p-5">
              <View className="gap-2">
                <View className="self-start rounded-full px-2.5 py-1" style={{ backgroundColor: '#F0F2EF' }}>
                  <AppText style={{ fontFamily: fontFamilies.hind.medium, fontSize: 12, lineHeight: 18, color: theme.colors.muted }}>
                    {t(`category.${item.category}` as TranslationKey)}
                  </AppText>
                </View>
                <AppText style={{ fontFamily: fontFamilies.anek.bold, fontSize: 34, lineHeight: 46, color: theme.colors.neel, fontVariant: ['tabular-nums'] }}>
                  {formatMoney(displayPrice, locale, t('common.currency'))}
                  <AppText style={{ fontFamily: fontFamilies.hind.regular, fontSize: 15, lineHeight: 24, color: theme.colors.subtle }}>
                    {' '}/ {t(`unit.${item.unit}` as TranslationKey)}
                  </AppText>
                </AppText>
                {item.emergency ? (
                  <View className="gap-2">
                    <AppText style={{ fontFamily: fontFamilies.hind.regular, fontSize: 14, lineHeight: 22, color: theme.colors.subtle, textDecorationLine: 'line-through' }}>
                      {formatMoney(item.price, locale, t('common.currency'))}
                    </AppText>
                    <DealTimer expiresAt={item.emergency.expiresAt} discountPercent={item.emergency.discountPercent} />
                  </View>
                ) : null}
              </View>

              <View className="flex-row flex-wrap gap-2">
                <View className="rounded-full border border-line bg-surface-muted px-3 py-1.5">
                  <AppText style={{ fontFamily: fontFamilies.hind.medium, fontSize: 13, lineHeight: 20, color: theme.colors.neel }}>
                    {t('common.minOrderQty')}: {formatNumber(item.minOrderQty, locale)}
                  </AppText>
                </View>
                <View className="rounded-full border border-line bg-surface-muted px-3 py-1.5">
                  <AppText style={{ fontFamily: fontFamilies.hind.medium, fontSize: 13, lineHeight: 20, color: theme.colors.neel }}>
                    {t('common.stock')}: {formatNumber(item.stock, locale)}
                  </AppText>
                </View>
                <View className="rounded-full border border-line bg-surface-muted px-3 py-1.5">
                  <AppText style={{ fontFamily: fontFamilies.hind.medium, fontSize: 13, lineHeight: 20, color: theme.colors.neel }}>
                    {t('common.rating')}: {rating.average.toFixed(1)} ({formatNumber(rating.count, locale)})
                  </AppText>
                </View>
              </View>

              <AppText variant="caption">{t('buyer.product.unitConversion')}</AppText>
            </Card>

            <Card className="gap-3 p-5">
              <AppText variant="label">{t('buyer.product.farmerTitle')}</AppText>
              <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 16, lineHeight: 24, color: theme.colors.neel }}>{item.sellerId}</AppText>
              <Link href={{ pathname: '/buyer/farmer/[farmerId]', params: { farmerId: item.sellerId } }}>
                <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 15, lineHeight: 24, color: theme.colors.primary }}>
                  {t('buyer.product.viewFarmer')}
                </AppText>
              </Link>
              <ReputationBadge reputation={item.reputation} />
            </Card>
          </View>
        </View>

        <View className={isDesktop ? 'flex-row gap-4' : 'gap-4'}>
          <Card className={isDesktop ? 'min-w-0 flex-1 gap-2 p-5' : 'gap-2 p-5'}>
            <AppText variant="label">{t('common.description')}</AppText>
            <AppText>{description}</AppText>
          </Card>

          <Card className={isDesktop ? 'min-w-0 flex-1 gap-2 p-5' : 'gap-2 p-5'}>
            <AppText variant="label">{t('common.harvestInfo')}</AppText>
            <AppText variant="caption">{t('common.district')}: {item.harvestInfo.district || t('common.notAvailable')}</AppText>
            <AppText variant="caption">{t('common.variety')}: {item.harvestInfo.variety || t('common.notAvailable')}</AppText>
            <AppText variant="caption">
              {t('common.date')}: {formatDateTime(item.harvestDate, locale, { dateOnly: true }) || t('common.notAvailable')}
            </AppText>
          </Card>
        </View>

        <ReviewSection productId={item.id} />

        <ConfirmDialog
          visible={wishlistRemoveOpen}
          title={t('buyer.wishlist.removeConfirmTitle')}
          message={t('buyer.wishlist.removeConfirmMessage')}
          confirmLabel={t('common.remove')}
          loading={wishlistMutation.isPending && wishlistMutation.variables?.saved === true}
          onConfirm={() => wishlistMutation.mutate({ productId: item.id, saved: true })}
          onCancel={() => setWishlistRemoveOpen(false)}
        />
      </View>
    </BuyerPage>
  );
}
