import { useQuery } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Alert, Share, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { StateView } from '@/components/common/StateView';
import { Stitch } from '@/components/common/Stitch';
import { BatchQr } from '@/components/farmer/BatchQr';
import { FarmerPage } from '@/components/farmer/FarmerPage';
import { batchShareMessage } from '@/features/farmer/batchShare';
import { farmerApiErrorKey } from '@/features/farmer/errorMessages';
import { listHarvestRecords } from '@/features/farmer/harvestService';
import { getProductBatch } from '@/features/farmer/productBatchService';
import { getProduct } from '@/features/farmer/productService';
import { useTranslation, type TranslationKey } from '@/i18n';
import { fontFamilies, theme } from '@/theme';
import { formatDateTime, formatNumber } from '@/utils/units';

export default function FarmerBatchDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, locale } = useTranslation();
  const [sharing, setSharing] = useState(false);
  const batch = useQuery({
    queryKey: ['farmer', 'product-batches', id],
    queryFn: () => getProductBatch(id),
    enabled: Boolean(id),
  });
  const product = useQuery({
    queryKey: ['farmer', 'product', batch.data?.productId],
    queryFn: () => getProduct(batch.data!.productId),
    enabled: Boolean(batch.data?.productId),
  });
  const harvests = useQuery({
    queryKey: ['farmer', 'harvest-records', 'for-batch-detail'],
    queryFn: () => listHarvestRecords({ limit: 100, offset: 0 }),
    enabled: Boolean(batch.data?.harvestRecordId),
  });

  const code = batch.data?.code ?? '';

  const copyCode = async () => {
    const copied = await Clipboard.setStringAsync(batchShareMessage(code));
    Alert.alert(
      t(copied ? 'common.success' : 'common.error'),
      t(copied ? 'farmer.batches.copySuccess' : 'farmer.batches.copyError'),
    );
  };

  const shareCode = async () => {
    setSharing(true);
    try {
      await Share.share({
        message: batchShareMessage(code),
        title: t('farmer.batches.shareTitle'),
      });
    } catch {
      Alert.alert(t('common.error'), t('farmer.batches.shareError'));
    } finally {
      setSharing(false);
    }
  };

  const harvest = (harvests.data?.items ?? []).find((h) => h.id === batch.data?.harvestRecordId);
  const harvestDateValue = harvest?.actualHarvestDate || harvest?.expectedHarvestDate;
  const harvestDate = harvestDateValue
    ? formatDateTime(harvestDateValue, locale, { dateOnly: true }) || harvestDateValue
    : t('common.notAvailable');
  const productName = product.data ? (locale === 'bn' ? product.data.name.bn : product.data.name.en) : t('common.notAvailable');

  return (
    <FarmerPage title={t('farmer.batches.detailTitle')} subtitle={t('farmer.batches.subtitle')}>
      {batch.isPending ? <StateView state="loading" /> : null}
      {batch.isError ? (
        <StateView state="error" message={t(farmerApiErrorKey((batch.error as { code?: string }).code))} onRetry={() => void batch.refetch()} />
      ) : null}
      {batch.data ? (
        <View className="items-start">
          <Card className="w-full max-w-[420px] items-center gap-4 p-5">
            <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: theme.colors.kapor, borderWidth: 1.5, borderColor: '#C8CEC4', marginTop: -4 }} />
            <Stitch count={16} color="#C9D1C8" length={6} gap={4} />
            <View className="items-center rounded-[12px] border border-line bg-surface-muted p-3">
              <BatchQr value={batch.data.code} size={200} />
            </View>
            <View className="w-full gap-2">
              <AppText style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 22, lineHeight: 32, color: theme.colors.neel, textAlign: 'center' }}>
                {productName}
              </AppText>
              <AppText variant="caption" className="text-center">{t('farmer.batches.codeHint')}</AppText>
              <View className="gap-1 rounded-[10px] bg-surface-muted px-3 py-3">
                <AppText variant="caption"><AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: theme.colors.neel }}>{t('farmer.batches.batchLabel')}: </AppText>{batch.data.code}</AppText>
                <AppText variant="caption"><AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: theme.colors.neel }}>{t('farmer.batches.harvestDateLabel')}: </AppText>{harvestDate}</AppText>
                <AppText variant="caption"><AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: theme.colors.neel }}>{t('common.quantity')}: </AppText>{formatNumber(batch.data.quantity, locale)} {t(`unit.${batch.data.unit}` as TranslationKey)}</AppText>
                <AppText variant="caption"><AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: theme.colors.neel }}>{t('common.status')}: </AppText>{t(`farmer.batches.status.${batch.data.status}` as TranslationKey)}</AppText>
                {batch.data.expiresAt ? <AppText variant="caption"><AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: theme.colors.neel }}>{t('farmer.batches.expiresAtLabel')}: </AppText>{formatDateTime(batch.data.expiresAt, locale, { dateOnly: true }) || batch.data.expiresAt}</AppText> : null}
              </View>
              <View className="flex-row flex-wrap gap-2 pt-1">
                <View className="min-w-[140px] flex-1">
                  <Button label={t('farmer.batches.copyAction')} variant="outline" onPress={() => void copyCode()} disabled={!code} />
                </View>
                <View className="min-w-[140px] flex-1">
                  <Button label={t('farmer.batches.shareAction')} variant="outline" onPress={() => void shareCode()} loading={sharing} disabled={sharing || !code} />
                </View>
              </View>
            </View>
          </Card>
        </View>
      ) : null}
    </FarmerPage>
  );
}
