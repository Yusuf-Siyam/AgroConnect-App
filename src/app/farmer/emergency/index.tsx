import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Alert, Pressable, View, useWindowDimensions } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { StateView } from '@/components/common/StateView';
import { TextField } from '@/components/common/TextField';
import { FarmerPage } from '@/components/farmer/FarmerPage';
import { LotCard } from '@/components/product/LotCard';
import {
  cancelEmergencyListing,
  createEmergencyListing,
  listMyEmergencyListings,
} from '@/features/farmer/emergencyService';
import { farmerApiErrorKey } from '@/features/farmer/errorMessages';
import { listProducts } from '@/features/farmer/productService';
import { useTranslation, type TranslationKey } from '@/i18n';
import { fontFamilies, theme } from '@/theme';
import { formatDateTime, formatMoney, formatNumber } from '@/utils/units';

export default function EmergencyListingsScreen() {
  const { t, locale } = useTranslation();
  const qc = useQueryClient();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const [productId, setProductId] = useState('');
  const [discountPercent, setDiscountPercent] = useState('10');
  const [availableQty, setAvailableQty] = useState('');
  const [expiresInHours, setExpiresInHours] = useState('24');
  const [formError, setFormError] = useState<string | null>(null);
  const [cancelError, setCancelError] = useState<TranslationKey | null>(null);

  const products = useQuery({
    queryKey: ['farmer', 'products', 'all-for-emergency'],
    queryFn: () => listProducts({ limit: 100, offset: 0 }),
  });
  const listings = useQuery({
    queryKey: ['farmer', 'emergency-listings'],
    queryFn: listMyEmergencyListings,
  });

  const activeProducts = useMemo(
    () => (products.data?.items ?? []).filter((p) => p.status === 'active' && !p.deleted),
    [products.data],
  );
  const selectedProduct = activeProducts.find((p) => p.id === productId) ?? null;

  const create = useMutation({
    mutationFn: createEmergencyListing,
    onSuccess: async () => {
      setFormError(null);
      setAvailableQty('');
      await qc.invalidateQueries({ queryKey: ['farmer', 'emergency-listings'] });
      await qc.invalidateQueries({ queryKey: ['farmer', 'products'] });
    },
    onError: (error) => setFormError(t(farmerApiErrorKey((error as { code?: string }).code))),
  });

  const cancel = useMutation({
    mutationFn: cancelEmergencyListing,
    onSuccess: async () => {
      setCancelError(null);
      await qc.invalidateQueries({ queryKey: ['farmer', 'emergency-listings'] });
      await qc.invalidateQueries({ queryKey: ['farmer', 'products'] });
    },
    onError: (error) => setCancelError(farmerApiErrorKey((error as { code?: string }).code)),
  });

  const confirmCancel = (listingId: string) => {
    Alert.alert(
      t('farmer.emergency.cancelConfirmTitle'),
      t('farmer.emergency.cancelConfirmMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('farmer.emergency.cancelAction'),
          style: 'destructive',
          onPress: () => {
            setCancelError(null);
            cancel.mutate(listingId);
          },
        },
      ],
    );
  };

  const submit = () => {
    if (!productId) { setFormError(t('farmer.emergency.productRequired')); return; }
    const discount = Number(discountPercent);
    const qty = Number(availableQty);
    const hours = Number(expiresInHours);
    if (!Number.isInteger(discount) || discount < 5 || discount > 50) {
      setFormError(t('farmer.emergency.discountInvalid')); return;
    }
    if (!Number.isInteger(qty) || qty <= 0) { setFormError(t('farmer.emergency.qtyInvalid')); return; }
    if (!Number.isInteger(hours) || hours < 1 || hours > 72) { setFormError(t('farmer.emergency.hoursInvalid')); return; }
    setFormError(null);
    create.mutate({ productId, discountPercent: discount, availableQty: qty, expiresInHours: hours });
  };

  const discountValue = Math.max(5, Math.min(50, Number(discountPercent) || 0));
  const hoursValue = Math.max(1, Math.min(72, Number(expiresInHours) || 0));
  const previewProduct = selectedProduct
    ? {
        ...selectedProduct,
        emergency: {
          id: 'preview',
          discountPercent: discountValue,
          discountedPrice: Math.round(selectedProduct.price * (1 - discountValue / 100)),
          expiresAt: new Date(Date.now() + hoursValue * 60 * 60 * 1000).toISOString(),
          availableQty: Math.max(0, Number(availableQty) || 0),
        },
      }
    : null;

  return (
    <FarmerPage title={t('farmer.emergency.title')} subtitle={t('farmer.emergency.subtitle')}>
      <View className={isDesktop ? 'flex-row items-start gap-4' : 'gap-4'}>
        <Card className={isDesktop ? 'min-w-0 flex-1 gap-4 p-5' : 'gap-4 p-5'}>
          <AppText style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 18, lineHeight: 28, color: theme.colors.neel }}>
            {t('farmer.emergency.createTitle')}
          </AppText>
          <View className="gap-2">
            <AppText variant="caption">{t('farmer.emergency.productLabel')}</AppText>
            {products.isPending ? <StateView state="loading" /> : null}
            {products.isError ? <AppText variant="error">{t(farmerApiErrorKey((products.error as { code?: string }).code))}</AppText> : null}
            <View className="flex-row flex-wrap gap-2">
              {activeProducts.map((p) => {
                const selected = productId === p.id;
                return (
                  <Pressable
                    key={p.id}
                    accessibilityRole="button"
                    accessibilityLabel={locale === 'bn' ? p.name.bn : p.name.en}
                    onPress={() => {
                      setProductId(p.id);
                      if (!availableQty) setAvailableQty(String(Math.max(1, p.stock)));
                    }}
                    className="min-h-[44px] rounded-full border px-4 py-2.5"
                    style={{ backgroundColor: selected ? theme.colors.primary : theme.colors.surface, borderColor: selected ? theme.colors.primary : theme.colors.line }}
                  >
                    <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: selected ? '#FFFFFF' : theme.colors.neel }}>
                      {locale === 'bn' ? p.name.bn : p.name.en}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View className="flex-row flex-wrap gap-4">
            <View className="min-w-[180px] flex-1">
              <TextField label={t('farmer.emergency.discountLabel')} value={discountPercent} onChangeText={setDiscountPercent} keyboardType="number-pad" />
            </View>
            <View className="min-w-[180px] flex-1">
              <TextField label={t('farmer.emergency.hoursLabel')} value={expiresInHours} onChangeText={setExpiresInHours} keyboardType="number-pad" />
            </View>
          </View>
          <TextField label={t('farmer.emergency.qtyLabel')} value={availableQty} onChangeText={setAvailableQty} keyboardType="number-pad" />
          {formError ? <AppText variant="error">{formError}</AppText> : null}
          {cancelError ? <AppText variant="error">{t(cancelError)}</AppText> : null}
          <View className="self-start">
            <Button label={t('farmer.emergency.createAction')} onPress={submit} loading={create.isPending} disabled={create.isPending} />
          </View>
        </Card>

        <View className={isDesktop ? 'w-[360px] gap-3' : 'gap-3'}>
          <Card className="gap-3 p-5">
            <View className="gap-1">
              <AppText style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 18, lineHeight: 28, color: theme.colors.neel }}>{t('farmer.emergency.previewTitle')}</AppText>
              <AppText variant="caption">{t('farmer.emergency.previewHint')}</AppText>
            </View>
            {previewProduct ? (
              <View className="items-start">
                <LotCard product={previewProduct as any} onPress={() => {}} />
                <View className="mt-3 w-full gap-1 rounded-[10px] border border-line bg-surface-muted px-3 py-3">
                  <AppText variant="caption">{t('farmer.emergency.discountValue', { value: discountValue })}</AppText>
                  <AppText variant="caption">{t('farmer.emergency.priceValue', { original: formatMoney(selectedProduct!.price, locale, t('common.currency')), discounted: formatMoney(previewProduct.emergency.discountedPrice, locale, t('common.currency')) })}</AppText>
                  <AppText variant="caption">{t('farmer.emergency.expiresAt', { date: formatDateTime(previewProduct.emergency.expiresAt, locale) || t('common.notAvailable') })}</AppText>
                </View>
              </View>
            ) : (
              <View className="rounded-card border border-line bg-surface-muted px-4 py-8">
                <AppText variant="caption" className="text-center">{t('farmer.emergency.selectProductPreview')}</AppText>
              </View>
            )}
          </Card>
        </View>
      </View>

      <View className="gap-3">
        <AppText style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 18, lineHeight: 28, color: theme.colors.neel }}>{t('farmer.emergency.listTitle')}</AppText>
        {listings.isPending ? <StateView state="loading" /> : null}
        {listings.isError ? <StateView state="error" message={t(farmerApiErrorKey((listings.error as { code?: string }).code))} onRetry={() => void listings.refetch()} /> : null}
        {!listings.isPending && !listings.isError && (listings.data?.length ?? 0) === 0 ? (
          <StateView state="empty" title={t('farmer.emergency.emptyTitle')} message={t('farmer.emergency.emptyMessage')} />
        ) : null}
        {(listings.data ?? []).map((listing) => (
          <Card key={listing.id} className="gap-2 p-4">
            <View className="flex-row flex-wrap items-start justify-between gap-3">
              <View className="flex-1 gap-1">
                <AppText style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 18, lineHeight: 28, color: theme.colors.neel }}>{listing.productId}</AppText>
                <AppText variant="caption">{t('farmer.emergency.discountValue', { value: listing.discountPercent })}</AppText>
                <AppText variant="caption">{t('farmer.emergency.priceValue', { original: formatMoney(listing.originalPrice, locale, t('common.currency')), discounted: formatMoney(listing.discountedPrice, locale, t('common.currency')) })}</AppText>
                <AppText variant="caption">{t('farmer.emergency.statusValue', { status: listing.status })}</AppText>
                <AppText variant="caption">{t('farmer.emergency.expiresAt', { date: formatDateTime(listing.expiresAt, locale) || t('common.notAvailable') })}</AppText>
              </View>
              {listing.status === 'active' ? (
                <View className="min-w-[140px]">
                  <Button label={t('farmer.emergency.cancelAction')} variant="outline" onPress={() => confirmCancel(listing.id)} loading={cancel.isPending} disabled={cancel.isPending} />
                </View>
              ) : null}
            </View>
          </Card>
        ))}
      </View>
    </FarmerPage>
  );
}
