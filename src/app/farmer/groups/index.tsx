import { useQuery } from '@tanstack/react-query';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, View } from 'react-native';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';

import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { StateView } from '@/components/common/StateView';
import { StatusBadge } from '@/components/common/StatusBadge';
import { TextField } from '@/components/common/TextField';
import { FarmerPage } from '@/components/farmer/FarmerPage';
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
import { theme } from '@/theme';
import { formatDateTime } from '@/utils/units';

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
  const selectedProductId = useWatch({ control, name: 'productId' });

  // Same farmer products query as /farmer/urgent, independent of the group list
  // so a group-list failure never blanks the product selector.
  const products = useQuery({
    queryKey: ['farmer', 'products', 'for-groups'],
    queryFn: () => listProducts({ limit: 100, offset: 0 }),
    refetchOnWindowFocus: false,
    retry: 1,
  });
  const eligibleProducts = useMemo(
    () =>
      (products.data?.items ?? []).filter(
        (item) => item.status === 'active' && !item.deleted && item.stock > 0,
      ),
    [products.data],
  );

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

  const onSubmit = handleSubmit(async (values) => {
    try {
      await createGroupPurchase(schema.parse(values));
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

  return (
    <FarmerPage title={t('farmer.groups.title')} subtitle={t('farmer.groups.subtitle')}>
      <Card className="gap-5 p-5 sm:p-6">
        <View className="gap-3">
          <AppText variant="sectionTitle">{t('farmer.groups.create')}</AppText>
          <View className="gap-2">
            <AppText variant="caption">{t('farmer.groups.selectProduct')}</AppText>
            {products.isPending ? (
              <View className="flex-row items-center gap-2 py-2">
                <ActivityIndicator size="small" color={theme.colors.primary} />
                <AppText variant="caption">{t('common.loading')}</AppText>
              </View>
            ) : products.isError ? (
              <View className="gap-2">
                <AppText variant="error">
                  {t(farmerApiErrorKey((products.error as { code?: string }).code))}
                </AppText>
                <Button
                  variant="outline"
                  className="self-start"
                  label={t('common.retry')}
                  onPress={() => void products.refetch()}
                />
              </View>
            ) : eligibleProducts.length === 0 ? (
              <AppText variant="caption">{t('farmer.groups.noEligibleProducts')}</AppText>
            ) : (
              <View className="flex-row flex-wrap gap-2">
                {eligibleProducts.map((item) => (
                  <Button
                    key={item.id}
                    variant={selectedProductId === item.id ? 'primary' : 'outline'}
                    className="max-w-full"
                    label={locale === 'bn' ? item.name.bn : item.name.en}
                    onPress={() => setValue('productId', item.id, { shouldValidate: true })}
                  />
                ))}
              </View>
            )}
            {errors.productId ? (
              <AppText variant="error">{t('farmer.groups.productRequired')}</AppText>
            ) : null}
          </View>
        </View>

        <View className="flex-row flex-wrap gap-4">
          {(['targetQuantity','quantityPerParticipant','discountPercent','maxParticipants','deadlineInDays'] as const).map((name) => (
            <View
              key={name}
              className="min-w-[200px] max-w-full flex-1 basis-full sm:basis-[46%] lg:basis-[30%]"
            >
              <Controller key={name} control={control} name={name} render={({ field: { onChange, value } }) => (
                <TextField label={t(`farmer.groups.${name}`)} keyboardType="number-pad" value={String(value ?? '')} onChangeText={onChange} error={errors[name] ? t('common.error') : undefined} />
              )} />
            </View>
          ))}
        </View>

        <View className="mt-1">
          <Button
            className="w-full sm:w-auto sm:min-w-[240px]"
            label={isSubmitting ? t('common.loading') : t('farmer.groups.createAction')}
            onPress={() => void onSubmit()}
            disabled={isSubmitting}
          />
        </View>
      </Card>

      <View className="gap-4">
        <AppText variant="sectionTitle">{t('farmer.groups.list')}</AppText>
        {listError ? (
          <StateView state="error" message={t(listError)} onRetry={() => void load(0, { refresh: true })} />
        ) : null}
        {cancelError ? <AppText variant="error">{t(cancelError)}</AppText> : null}
        {loading ? <StateView state="loading" /> : null}
        {!loading && !listError && groups.length === 0 ? (
          <StateView state="empty" title={t('farmer.groups.empty')} />
        ) : null}
        {groups.map((item) => (
          <Card key={item.id} className="gap-2">
            <StatusBadge status={item.status} kind="group" />
            {item.failureReason ? (
              <AppText variant="error">
                {t(`buyer.groups.failure.${item.failureReason}` as TranslationKey)}
              </AppText>
            ) : null}
            <AppText variant="caption">{t('buyer.groups.progress', { committed: item.committedQuantity, target: item.targetQuantity, unit: item.unit })}</AppText>
            <AppText variant="caption">{t('buyer.groups.deadline', { date: formatDateTime(item.deadline, locale, { dateOnly: true }) })}</AppText>
            {item.status === 'open' ? (
              <Button
                variant="outline"
                className="mt-1 self-start"
                label={t('farmer.groups.cancelAction')}
                onPress={() => confirmCancel(item.id)}
                loading={cancellingId === item.id}
                disabled={cancellingId !== null}
              />
            ) : null}
          </Card>
        ))}
        {list && groups.length < list.total ? (
          <Button
            variant="outline"
            label={t('common.loadMore')}
            onPress={() => void load(offset)}
            loading={loadingMore}
            disabled={loadingMore}
          />
        ) : null}
      </View>
    </FarmerPage>
  );
}
