import { useQuery } from '@tanstack/react-query';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, View, useWindowDimensions } from 'react-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { StateView } from '@/components/common/StateView';
import { StatusBadge } from '@/components/common/StatusBadge';
import { StitchProgress } from '@/components/common/StitchProgress';
import { TextField } from '@/components/common/TextField';
import { FarmerPage } from '@/components/farmer/FarmerPage';
import { LotCard } from '@/components/product/LotCard';
import {
  cancelGroupPurchase,
  createGroupPurchase,
  listMyGroupPurchases,
  type FarmerGroupPurchase,
  type FarmerGroupPurchaseList,
} from '@/features/farmer/groupService';
import { farmerApiErrorKey } from '@/features/farmer/errorMessages';
import { listProducts } from '@/features/farmer/productService';
import { useTranslation, type TranslationKey } from '@/i18n';
import { fontFamilies, theme } from '@/theme';
import { formatDateTime, formatMoney, formatNumber } from '@/utils/units';

const PAGE_SIZE = 20;

const schema = z.object({
  productId: z.string().min(1),
  targetQuantity: z.coerce.number().int().positive(),
  quantityPerParticipant: z.coerce.number().int().positive(),
  discountPercent: z.coerce.number().int().min(5).max(40),
  maxParticipants: z.coerce.number().int().min(2).max(50),
  deadlineInDays: z.coerce.number().int().min(1).max(7),
});

type FormValues = z.input<typeof schema>;

export default function FarmerGroupsScreen() {
  const { t, locale } = useTranslation();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const [groups, setGroups] = useState<FarmerGroupPurchase[]>([]);
  const [list, setList] = useState<FarmerGroupPurchaseList | null>(null);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [listError, setListError] = useState<TranslationKey | null>(null);
  const [cancelError, setCancelError] = useState<TranslationKey | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const { control, handleSubmit, setValue, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { productId: '', targetQuantity: 20, quantityPerParticipant: 10, discountPercent: 10, maxParticipants: 5, deadlineInDays: 3 },
  });
  const values = useWatch({ control });
  const selectedProductId = values.productId;

  // Same farmer products query as /farmer/urgent, independent of the group list
  // so a group-list failure never blanks the product selector.
  const products = useQuery({
    queryKey: ['farmer', 'products', 'for-groups'],
    queryFn: () => listProducts({ limit: 100, offset: 0 }),
    refetchOnWindowFocus: false,
    retry: 1,
  });
  const eligibleProducts = useMemo(
    () => (products.data?.items ?? []).filter((item) => item.status === 'active' && !item.deleted && item.stock > 0),
    [products.data],
  );
  const selectedProduct = eligibleProducts.find((p) => p.id === selectedProductId) ?? null;

  const load = useCallback(async (nextOffset: number, options: { refresh?: boolean } = {}) => {
    const reset = options.refresh === true || nextOffset === 0;
    if (reset) setLoading(true);
    else setLoadingMore(true);
    try {
      const g = await listMyGroupPurchases({ limit: PAGE_SIZE, offset: nextOffset });
      setGroups((current) => (reset ? g.items : [...current, ...g.items]));
      setList(g);
      setOffset(nextOffset + g.items.length);
      setListError(null);
    } catch (error) {
      setListError(farmerApiErrorKey((error as { code?: string }).code));
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void load(0);
    });
    return () => { active = false; };
  }, [load]);

  const onSubmit = handleSubmit(async (formValues) => {
    try {
      await createGroupPurchase(schema.parse(formValues));
      Alert.alert(t('common.success'), t('farmer.groups.created'));
      await load(0, { refresh: true });
    } catch {
      Alert.alert(t('common.error'), t('farmer.groups.createError'));
    }
  });

  const cancel = useCallback(async (id: string) => {
    setCancelError(null);
    setCancellingId(id);
    try {
      await cancelGroupPurchase(id);
      await load(0, { refresh: true });
    } catch (error) {
      setCancelError(farmerApiErrorKey((error as { code?: string }).code));
    } finally {
      setCancellingId(null);
    }
  }, [load]);

  const confirmCancel = (id: string) => {
    Alert.alert(t('farmer.groups.cancelConfirmTitle'), t('farmer.groups.cancelConfirmMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('farmer.groups.cancelAction'),
        style: 'destructive',
        onPress: () => void cancel(id),
      },
    ]);
  };

  const discountPercent = Number(values.discountPercent) || 0;
  const targetQuantity = Number(values.targetQuantity) || 0;
  const previewProduct = selectedProduct
    ? { ...selectedProduct, price: Math.max(0, Math.round(selectedProduct.price * (1 - Math.min(40, Math.max(0, discountPercent)) / 100))) }
    : null;

  return (
    <FarmerPage title={t('farmer.groups.title')} subtitle={t('farmer.groups.subtitle')}>
      <View className={isDesktop ? 'flex-row items-start gap-4' : 'gap-4'}>
        <Card className={isDesktop ? 'min-w-0 flex-1 gap-5 p-5 sm:p-6' : 'gap-5 p-5 sm:p-6'}>
          <View className="gap-3">
            <AppText style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 18, lineHeight: 28, color: theme.colors.neel }}>{t('farmer.groups.create')}</AppText>
            <View className="gap-2">
              <AppText variant="caption">{t('farmer.groups.selectProduct')}</AppText>
              {products.isPending ? (
                <View className="flex-row items-center gap-2 py-2">
                  <ActivityIndicator size="small" color={theme.colors.primary} />
                  <AppText variant="caption">{t('common.loading')}</AppText>
                </View>
              ) : products.isError ? (
                <View className="gap-2">
                  <AppText variant="error">{t(farmerApiErrorKey((products.error as { code?: string }).code))}</AppText>
                  <View className="self-start"><Button variant="outline" label={t('common.retry')} onPress={() => void products.refetch()} /></View>
                </View>
              ) : eligibleProducts.length === 0 ? (
                <AppText variant="caption">{t('farmer.groups.noEligibleProducts')}</AppText>
              ) : (
                <View className="flex-row flex-wrap gap-2">
                  {eligibleProducts.map((item) => {
                    const selected = selectedProductId === item.id;
                    return (
                      <Pressable
                        key={item.id}
                        accessibilityRole="button"
                        accessibilityLabel={locale === 'bn' ? item.name.bn : item.name.en}
                        onPress={() => setValue('productId', item.id, { shouldValidate: true })}
                        className="min-h-[44px] rounded-full border px-4 py-2.5"
                        style={{ backgroundColor: selected ? theme.colors.primary : theme.colors.surface, borderColor: selected ? theme.colors.primary : theme.colors.line }}
                      >
                        <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: selected ? '#FFFFFF' : theme.colors.neel }}>
                          {locale === 'bn' ? item.name.bn : item.name.en}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              )}
              {errors.productId ? <AppText variant="error">{t('farmer.groups.productRequired')}</AppText> : null}
            </View>
          </View>

          <View className="flex-row flex-wrap gap-4">
            {(['targetQuantity','quantityPerParticipant','discountPercent','maxParticipants','deadlineInDays'] as const).map((name) => (
              <View key={name} className="min-w-[200px] max-w-full flex-1 basis-full sm:basis-[46%]">
                <Controller control={control} name={name} render={({ field: { onChange, value } }) => (
                  <TextField label={t(`farmer.groups.${name}`)} keyboardType="number-pad" value={String(value ?? '')} onChangeText={onChange} error={errors[name] ? t('common.error') : undefined} />
                )} />
              </View>
            ))}
          </View>

          <View className="mt-1 self-start">
            <Button label={isSubmitting ? t('common.loading') : t('farmer.groups.createAction')} onPress={() => void onSubmit()} disabled={isSubmitting} />
          </View>
        </Card>

        <View className={isDesktop ? 'w-[360px] gap-3' : 'gap-3'}>
          <Card className="gap-3 p-5">
            <View className="gap-1">
              <AppText style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 18, lineHeight: 28, color: theme.colors.neel }}>{t('farmer.groups.previewTitle')}</AppText>
              <AppText variant="caption">{t('farmer.groups.previewHint')}</AppText>
            </View>
            {previewProduct ? (
              <View className="gap-3">
                <LotCard product={previewProduct as any} onPress={() => {}} />
                <View className="gap-2 rounded-[10px] border border-line bg-surface-muted px-3 py-3">
                  <AppText variant="caption">{t('farmer.emergency.discountValue', { value: Math.min(40, Math.max(0, discountPercent)) })}</AppText>
                  <AppText variant="caption">{t('buyer.groups.progress', { committed: 0, target: Math.max(0, targetQuantity), unit: t(`unit.${selectedProduct!.unit}` as TranslationKey) })}</AppText>
                  <StitchProgress current={0} target={Math.max(0, targetQuantity)} color={theme.colors.primary} />
                </View>
              </View>
            ) : (
              <View className="rounded-card border border-line bg-surface-muted px-4 py-8">
                <AppText variant="caption" className="text-center">{t('farmer.groups.selectProductPreview')}</AppText>
              </View>
            )}
          </Card>
        </View>
      </View>

      <View className="gap-4">
        <AppText style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 18, lineHeight: 28, color: theme.colors.neel }}>{t('farmer.groups.list')}</AppText>
        {listError ? <StateView state="error" message={t(listError)} onRetry={() => void load(0, { refresh: true })} /> : null}
        {cancelError ? <AppText variant="error">{t(cancelError)}</AppText> : null}
        {loading ? <StateView state="loading" /> : null}
        {!loading && !listError && groups.length === 0 ? <StateView state="empty" title={t('farmer.groups.empty')} /> : null}
        {groups.map((item) => (
          <Card key={item.id} className="gap-3 p-4">
            <View className="flex-row flex-wrap items-start justify-between gap-3">
              <View className="min-w-[220px] flex-1 gap-2">
                <StatusBadge status={item.status} kind="group" />
                {item.failureReason ? <AppText variant="error">{t(`buyer.groups.failure.${item.failureReason}` as TranslationKey)}</AppText> : null}
                <AppText variant="caption">{t('buyer.groups.progress', { committed: item.committedQuantity, target: item.targetQuantity, unit: item.unit })}</AppText>
                <StitchProgress current={item.committedQuantity} target={item.targetQuantity} color={theme.colors.primary} />
                <AppText variant="caption">{t('buyer.groups.deadline', { date: formatDateTime(item.deadline, locale, { dateOnly: true }) })}</AppText>
              </View>
              {item.status === 'open' ? (
                <View className="min-w-[140px]">
                  <Button variant="outline" label={t('farmer.groups.cancelAction')} onPress={() => confirmCancel(item.id)} loading={cancellingId === item.id} disabled={cancellingId !== null} />
                </View>
              ) : null}
            </View>
          </Card>
        ))}
        {list && groups.length < list.total ? (
          <Button variant="outline" label={t('common.loadMore')} onPress={() => void load(offset)} loading={loadingMore} disabled={loadingMore} />
        ) : null}
      </View>
    </FarmerPage>
  );
}
