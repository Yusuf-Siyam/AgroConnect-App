import { useMutation } from '@tanstack/react-query';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { BuyerPage } from '@/components/buyer/BuyerPage';
import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Stitch } from '@/components/common/Stitch';
import { TextField } from '@/components/common/TextField';
import { ReputationBadge } from '@/components/buyer/ReputationBadge';
import { buyerApiErrorKey } from '@/features/buyer/errorMessages';
import { traceProductBatch } from '@/features/buyer/traceService';
import type { ProductBatchTrace } from '@/features/buyer/traceTypes';
import { useTranslation } from '@/i18n';
import { fontFamilies, statusColors, theme } from '@/theme';
import { formatDateTime, formatNumber } from '@/utils/units';

function TraceResult({ trace }: { trace: ProductBatchTrace }) {
  const { t, locale } = useTranslation();
  const name = locale === 'bn' ? trace.productName.bn : trace.productName.en;
  const harvestDate = trace.harvestDate
    ? formatDateTime(trace.harvestDate, locale, { dateOnly: true }) || t('common.notAvailable')
    : t('common.notAvailable');
  const producedAt = formatDateTime(trace.producedAt, locale, { dateOnly: true }) || t('common.notAvailable');

  const steps = [
    { key: 'field', label: `${t('trace.stage.field')}${trace.harvestDate ? ` (${harvestDate})` : ''}` },
    { key: 'batch', label: `${t('trace.stage.batch')} (${producedAt})` },
    { key: 'listed', label: t('trace.stage.listed') },
    { key: 'buyer', label: t('trace.stage.buyer') },
  ];
  const listedDone = trace.status === 'active';

  return (
    <View className="gap-4">
      <Card className="gap-4 p-5" style={{ borderColor: '#CBE3D6' }}>
        <View className="flex-row items-center gap-3">
          <View className="h-12 w-12 items-center justify-center rounded-full" style={{ backgroundColor: '#E3F1E9' }}>
            <Ionicons name="checkmark-circle" size={28} color={statusColors.done} />
          </View>
          <View className="flex-1 gap-1">
            <AppText style={{ fontFamily: fontFamilies.anek.bold, fontSize: 22, lineHeight: 32, color: statusColors.done }}>
              {t('buyer.trace.verifiedTitle')}
            </AppText>
            <AppText variant="caption">{t('buyer.trace.verifiedMessage')}</AppText>
          </View>
        </View>
        <Stitch count={16} color={statusColors.done} />
      </Card>

      <Card className="gap-4 p-5">
        <AppText style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 20, lineHeight: 30, color: theme.colors.neel }}>
          {name || trace.crop}
        </AppText>
        <View className="gap-2">
          <AppText variant="caption"><AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: theme.colors.neel }}>{t('buyer.trace.crop', { value: '' }).replace(': ', '')}: </AppText>{trace.crop}</AppText>
          <AppText variant="caption"><AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: theme.colors.neel }}>{t('common.farmer')}: </AppText>{trace.farmerDisplayName}</AppText>
          <AppText variant="caption"><AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: theme.colors.neel }}>{t('common.district')}: </AppText>{trace.district || t('common.notAvailable')}</AppText>
          <AppText variant="caption"><AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: theme.colors.neel }}>{t('common.harvestDate')}: </AppText>{harvestDate}</AppText>
          <AppText variant="caption"><AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: theme.colors.neel }}>{t('common.quantity')}: </AppText>{formatNumber(trace.quantity, locale)} {t(`unit.${trace.unit}` as never)}</AppText>
          <AppText variant="caption"><AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: theme.colors.neel }}>{t('common.status')}: </AppText>{t(`farmer.batches.status.${trace.status}` as never)}</AppText>
        </View>
        <ReputationBadge
          reputation={{
            farmerId: '',
            score: trace.reputation.score,
            isNew: trace.reputation.isNew,
            reviewCount: trace.reputation.reviewCount,
            deliveredCount: 0,
            cancelledCount: 0,
            rejectedCount: 0,
            breakdown: {
              rating: { weight: 0, componentScore: 0, averageRating: 0 },
              delivered: { weight: 0, componentScore: 0, deliveredCount: 0, decisionCount: 0 },
              cancelReject: { weight: 0, componentScore: 0, cancelledCount: 0, rejectedCount: 0, decisionCount: 0 },
            },
            createdAt: '',
            updatedAt: '',
          }}
        />
      </Card>

      <Card className="gap-4 p-5">
        <AppText variant="label">{t('buyer.trace.journeyTitle')}</AppText>
        <View className="gap-0">
          {steps.map((step, index) => {
            const done = index < 3 || (index === 2 ? listedDone : true);
            const isLast = index === steps.length - 1;
            const dotColor = done ? statusColors.done : theme.colors.line;
            return (
              <View key={step.key} className="flex-row gap-3">
                <View className="items-center" style={{ width: 24 }}>
                  <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: dotColor, marginTop: 4, borderWidth: 2, borderColor: done ? '#BFE0CF' : '#E1E3DD' }} />
                  {!isLast ? (
                    <View style={{ width: 3, flex: 1, minHeight: 34, backgroundColor: done ? statusColors.done : theme.colors.line, borderRadius: 2, marginVertical: 2 }} />
                  ) : null}
                </View>
                <View className="flex-1 pb-4">
                  <AppText style={{ fontFamily: done ? fontFamilies.hind.semibold : fontFamilies.hind.regular, fontSize: 15, lineHeight: 24, color: done ? theme.colors.neel : theme.colors.muted }}>
                    {step.label}
                  </AppText>
                  <AppText variant="caption">{done ? t('buyer.trace.stageDone') : t('buyer.trace.stagePending')}</AppText>
                </View>
              </View>
            );
          })}
        </View>
      </Card>
    </View>
  );
}

export default function BuyerTraceScreen() {
  const { t } = useTranslation();
  const [code, setCode] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanned, setScanned] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const canScan = Platform.OS !== 'web';

  const trace = useMutation({
    mutationFn: traceProductBatch,
    onSuccess: () => {
      setScanning(false);
      setScanned(false);
    },
    onError: () => {
      // Allow the camera to scan again after a failed lookup instead of staying locked.
      setScanned(false);
    },
  });

  const submit = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return;
    trace.mutate(trimmed);
  };

  const notFound = trace.isError;

  return (
    <BuyerPage title={t('buyer.trace.title')} subtitle={t('buyer.trace.subtitle')}>
      <Card className="gap-3 p-5">
        <TextField
          label={t('buyer.trace.codeLabel')}
          placeholder={t('buyer.trace.codePlaceholder')}
          value={code}
          onChangeText={setCode}
          autoCapitalize="none"
        />
        <View className="self-start min-w-[160px]">
          <Button
            label={t('buyer.trace.lookupAction')}
            onPress={() => submit(code)}
            loading={trace.isPending}
            disabled={!code.trim()}
          />
        </View>
      </Card>

      {canScan ? (
        <Card className="gap-3 p-5">
          <AppText variant="label">{t('buyer.trace.cameraTitle')}</AppText>
          <AppText variant="caption">{t('buyer.trace.cameraPermission')}</AppText>
          {!permission?.granted ? (
            <View className="self-start"><Button label={t('buyer.trace.allowCamera')} onPress={() => void requestPermission()} variant="outline" /></View>
          ) : (
            <View className="self-start">
              <Button
                label={scanning ? t('buyer.trace.stopScan') : t('buyer.trace.scanAction')}
                onPress={() => {
                  setScanned(false);
                  setScanning((value) => !value);
                }}
                variant="outline"
              />
            </View>
          )}
          {scanning && permission?.granted ? (
            <View className="overflow-hidden rounded-[12px] border border-line" style={{ height: 260 }}>
              <CameraView
                style={{ flex: 1 }}
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={
                  scanned
                    ? undefined
                    : ({ data }) => {
                        setScanned(true);
                        setCode(data);
                        submit(data);
                      }
                }
              />
            </View>
          ) : null}
        </Card>
      ) : (
        <Card className="gap-2 p-5">
          <AppText variant="label">{t('buyer.trace.cameraTitle')}</AppText>
          <AppText variant="caption">{t('buyer.trace.webManualOnly')}</AppText>
        </Card>
      )}

      {notFound ? (
        <Card className="gap-4 p-5" style={{ borderColor: '#F2CFCB' }}>
          <View className="flex-row items-center gap-3">
            <View className="h-12 w-12 items-center justify-center rounded-full" style={{ backgroundColor: theme.colors.sindurTint }}>
              <Ionicons name="close-circle" size={28} color={statusColors.rejected} />
            </View>
            <View className="flex-1 gap-1">
              <AppText style={{ fontFamily: fontFamilies.anek.bold, fontSize: 22, lineHeight: 32, color: statusColors.rejected }}>
                {t('buyer.trace.notFoundTitle')}
              </AppText>
              <AppText variant="caption">{t('buyer.trace.notFoundMessage')}</AppText>
              <AppText variant="caption">{t(buyerApiErrorKey((trace.error as { code?: string }).code))}</AppText>
            </View>
          </View>
          <View className="self-start">
            <Button label={t('common.retry')} variant="outline" onPress={() => submit(code)} />
          </View>
        </Card>
      ) : null}

      {trace.data ? <TraceResult trace={trace.data} /> : null}
    </BuyerPage>
  );
}
