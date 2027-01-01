import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, router, type Href } from 'expo-router';
import { Alert, Pressable, View, useWindowDimensions } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { StateView } from '@/components/common/StateView';
import { Stitch } from '@/components/common/Stitch';
import { BatchQr } from '@/components/farmer/BatchQr';
import { FarmerPage } from '@/components/farmer/FarmerPage';
import { farmerApiErrorKey } from '@/features/farmer/errorMessages';
import { listHarvestRecords } from '@/features/farmer/harvestService';
import { deleteProductBatch, listProductBatches } from '@/features/farmer/productBatchService';
import { listProducts } from '@/features/farmer/productService';
import { useTranslation, type TranslationKey } from '@/i18n';
import { fontFamilies, theme } from '@/theme';
import { formatDateTime, formatNumber } from '@/utils/units';

export default function FarmerBatchesScreen() {
  const { t, locale } = useTranslation();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;

  const batches = useQuery({
    queryKey: ['farmer', 'product-batches'],
    queryFn: () => listProductBatches({ limit: 100, offset: 0 }),
    refetchOnWindowFocus: false,
    retry: 1,
  });
  const products = useQuery({
    queryKey: ['farmer', 'products', 'for-batches'],
    queryFn: () => listProducts({ limit: 100, offset: 0 }),
    refetchOnWindowFocus: false,
    retry: 1,
  });
  const harvests = useQuery({
    queryKey: ['farmer', 'harvest-records', 'for-batches'],
    queryFn: () => listHarvestRecords({ limit: 100, offset: 0 }),
    refetchOnWindowFocus: false,
    retry: 1,
  });

  const remove = useMutation({
    mutationFn: deleteProductBatch,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['farmer', 'product-batches'] });
    },
  });

  const productName = (productId: string) => {
    const p = (products.data?.items ?? []).find((item) => item.id === productId);
    if (!p) return productId;
    return locale === 'bn' ? p.name.bn : p.name.en;
  };

  const harvestDate = (harvestRecordId?: string) => {
    if (!harvestRecordId) return t('common.notAvailable');
    const h = (harvests.data?.items ?? []).find((item) => item.id === harvestRecordId);
    if (!h) return t('common.notAvailable');
    const value = h.actualHarvestDate || h.expectedHarvestDate;
    return formatDateTime(value, locale, { dateOnly: true }) || value || t('common.notAvailable');
  };

  return (
    <FarmerPage
      title={t('farmer.batches.title')}
      subtitle={t('farmer.batches.subtitle')}
      action={<Button label={t('farmer.batches.addAction')} onPress={() => router.push('/farmer/batches/new' as Href)} />}
    >
      {remove.isError ? (
        <AppText variant="error">{t(farmerApiErrorKey((remove.error as { code?: string }).code))}</AppText>
      ) : null}
      {batches.isPending ? <StateView state="loading" /> : null}
      {batches.isError ? (
        <StateView
          state="error"
          message={t(farmerApiErrorKey((batches.error as { code?: string }).code))}
          onRetry={() => void batches.refetch()}
        />
      ) : null}
      {!batches.isPending && !batches.isError && (batches.data?.items.length ?? 0) === 0 ? (
        <StateView state="empty" title={t('farmer.batches.emptyTitle')} message={t('farmer.batches.emptyMessage')} />
      ) : null}

      <View className="flex-row flex-wrap gap-4">
        {(batches.data?.items ?? []).map((batch) => (
          <View
            key={batch.id}
            className="overflow-hidden rounded-card border border-line bg-surface"
            style={{ width: isDesktop ? '31.5%' : '100%', minWidth: isDesktop ? 280 : 0 }}
          >
            <View className="items-center px-4 pt-3">
              <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: theme.colors.kapor, borderWidth: 1.5, borderColor: '#C8CEC4' }} />
            </View>
            <View className="items-center px-4 pt-3">
              <Stitch count={14} color="#C9D1C8" length={6} gap={4} />
            </View>

            <View className="gap-4 p-4">
              <Link href={{ pathname: '/farmer/batches/[id]', params: { id: batch.id } } as unknown as Href} asChild>
                <Pressable accessibilityRole="link" accessibilityLabel={batch.code} className="items-center gap-4 active:opacity-90">
                  <View className="items-center rounded-[12px] border border-line bg-surface-muted p-3">
                    <BatchQr value={batch.code} size={160} />
                  </View>
                  <View className="w-full gap-2">
                    <AppText style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 20, lineHeight: 30, color: theme.colors.neel, textAlign: 'center' }}>
                      {productName(batch.productId)}
                    </AppText>
                    <View className="gap-1 rounded-[10px] bg-surface-muted px-3 py-3">
                      <AppText variant="caption">
                        <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: theme.colors.neel }}>{t('farmer.batches.batchLabel')}: </AppText>
                        {batch.code}
                      </AppText>
                      <AppText variant="caption">
                        <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: theme.colors.neel }}>{t('farmer.batches.harvestDateLabel')}: </AppText>
                        {harvestDate(batch.harvestRecordId)}
                      </AppText>
                      <AppText variant="caption">
                        <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: theme.colors.neel }}>{t('common.quantity')}: </AppText>
                        {formatNumber(batch.quantity, locale)} {t(`unit.${batch.unit}` as TranslationKey)}
                      </AppText>
                      <AppText variant="caption">
                        <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: theme.colors.neel }}>{t('common.status')}: </AppText>
                        {t(`farmer.batches.status.${batch.status}` as TranslationKey)}
                      </AppText>
                    </View>
                  </View>
                </Pressable>
              </Link>

              <View className="flex-row gap-2">
                <View className="flex-1">
                  <Button
                    label={t('farmer.batches.viewAction')}
                    variant="outline"
                    onPress={() => router.push({ pathname: '/farmer/batches/[id]', params: { id: batch.id } } as unknown as Href)}
                  />
                </View>
                <View className="flex-1">
                  <Button
                    label={t('farmer.batches.deleteAction')}
                    variant="danger"
                    onPress={() =>
                      Alert.alert(t('farmer.batches.deleteConfirmTitle'), t('farmer.batches.deleteConfirmMessage'), [
                        { text: t('common.cancel'), style: 'cancel' },
                        { text: t('common.delete'), style: 'destructive', onPress: () => remove.mutate(batch.id) },
                      ])
                    }
                  />
                </View>
              </View>
            </View>
          </View>
        ))}
      </View>
    </FarmerPage>
  );
}
