import { useCallback, useEffect, useState } from 'react';
import { Image, RefreshControl, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Screen } from '@/components/common/Screen';
import { Skeleton } from '@/components/common/Skeleton';
import { StateView } from '@/components/common/StateView';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Toast } from '@/components/common/Toast';
import { DashboardHeader } from '@/components/navigation/DashboardHeader';
import { NavigationBackButton } from '@/components/navigation/NavigationBackButton';
import { buyerApiErrorKey } from '@/features/buyer/errorMessages';
import { getGroupPurchase, joinGroupPurchase, leaveGroupPurchase, type GroupPurchase } from '@/features/buyer/groupService';
import { getMarketplaceProduct } from '@/features/buyer/marketplaceService';
import { useTranslation, type TranslationKey } from '@/i18n';
import { formatDateTime, formatMoney } from '@/utils/units';

type ProductPreview = { name: { bn: string; en: string }; imageUrl?: string; regularPrice: number };

export default function BuyerGroupDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, locale } = useTranslation();
  const router = useRouter();
  const [group, setGroup] = useState<GroupPurchase | null>(null);
  const [preview, setPreview] = useState<ProductPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [joining, setJoining] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [error, setError] = useState<TranslationKey | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  const load = useCallback(async (options: { refresh?: boolean } = {}) => {
    if (!id) return;
    if (options.refresh) setRefreshing(true);
    else setLoading(true);
    try {
      const next = await getGroupPurchase(id);
      setGroup(next);
      setError(null);
      try {
        const product = await getMarketplaceProduct(next.productId);
        setPreview({ name: product.name, imageUrl: product.images?.[0], regularPrice: product.price });
      } catch {
        // Product preview is best-effort; group details remain usable.
      }
    } catch (loadError) {
      setError(buyerApiErrorKey((loadError as { code?: string }).code));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const onJoin = async () => {
    if (!id) return;
    setJoining(true);
    try {
      const res = await joinGroupPurchase(id);
      setGroup(res.group);
      setToast({ message: t('buyer.groups.joined'), tone: 'success' });
    } catch (e) {
      setToast({ message: t(buyerApiErrorKey((e as { code?: string }).code)), tone: 'error' });
    } finally {
      setJoining(false);
    }
  };

  const onLeave = async () => {
    if (!id) return;
    setLeaving(true);
    try {
      const next = await leaveGroupPurchase(id);
      setGroup(next);
      setToast({ message: t('buyer.groups.left'), tone: 'success' });
    } catch (e) {
      setToast({ message: t(buyerApiErrorKey((e as { code?: string }).code)), tone: 'error' });
    } finally {
      setLeaving(false);
      setLeaveOpen(false);
    }
  };

  const title = t('buyer.groups.detailTitle');
  const action = <Button label={t('buyer.groups.refresh')} variant="outline" onPress={() => void load({ refresh: true })} loading={refreshing} />;

  const body = () => {
    if (loading) {
      return (
        <View className="gap-3">
          <Skeleton height={32} />
          <Skeleton height={220} />
        </View>
      );
    }

    if (error || !group) {
      return (
        <View className="gap-3">
          <StateView
            state="error"
            title={t('buyer.groups.loadErrorTitle')}
            message={t(error ?? 'buyer.groups.notFound')}
            onRetry={() => void load({ refresh: true })}
          />
          <Button label={t('buyer.groups.browseMarket')} variant="outline" onPress={() => router.push('/buyer' as never)} />
        </View>
      );
    }

    const progress = group.targetQuantity > 0 ? Math.min(1, group.committedQuantity / group.targetQuantity) : 0;
    const name = preview ? (locale === 'bn' ? preview.name.bn || preview.name.en : preview.name.en || preview.name.bn) : t('buyer.groups.productUnknown');
    const regular = preview?.regularPrice;
    const groupPrice = typeof regular === 'number' ? Math.round(regular * (1 - group.discountPercent / 100) * 100) / 100 : undefined;
    const savings = typeof regular === 'number' && typeof groupPrice === 'number' ? Math.max(0, regular - groupPrice) : undefined;

    return (
      <>
        <Card className="gap-3">
          <View className="flex-row gap-3">
            {preview?.imageUrl ? (
              <Image source={{ uri: preview.imageUrl }} style={{ width: 88, height: 88, borderRadius: 12, backgroundColor: '#e5e7eb' }} />
            ) : (
              <View style={{ width: 88, height: 88, borderRadius: 12, backgroundColor: '#e5e7eb' }} className="items-center justify-center">
                <AppText variant="caption">{t('common.noImage')}</AppText>
              </View>
            )}
            <View className="flex-1 gap-1">
              <AppText className="font-semibold text-lg">{name}</AppText>
              <View className="flex-row items-center gap-2">
                <AppText variant="caption">{t('buyer.groups.status')}</AppText>
                <StatusBadge status={group.status} kind="group" />
              </View>
            </View>
          </View>

          <AppText className="text-sm text-gray-700">{t('buyer.groups.discount', { percent: group.discountPercent })}</AppText>
          {typeof regular === 'number' && typeof groupPrice === 'number' ? (
            <View className="gap-1">
              <AppText variant="caption">{t('buyer.groups.regularPrice')}: {formatMoney(regular, locale, t('common.currency'))}</AppText>
              <AppText variant="label">{t('buyer.groups.groupPrice')}: {formatMoney(groupPrice, locale, t('common.currency'))}</AppText>
              <AppText variant="caption" className="text-primary-dark">{t('buyer.groups.savings')}: {formatMoney(savings ?? 0, locale, t('common.currency'))}</AppText>
            </View>
          ) : null}

          <AppText className="text-sm text-gray-600">{t('buyer.groups.perParticipant', { qty: group.quantityPerParticipant, unit: t(`unit.${group.unit}` as TranslationKey) })}</AppText>
          <AppText className="text-sm text-gray-600">{t('buyer.groups.deadline', { date: formatDateTime(group.deadline, locale, { dateOnly: true }) || t('common.notAvailable') })}</AppText>

          <View className="mt-1 h-2 overflow-hidden rounded-full bg-gray-200">
            <View className="h-2 bg-primary-600" style={{ width: `${progress * 100}%` }} />
          </View>
          <AppText className="text-xs text-gray-600">{t('buyer.groups.progress', { committed: group.committedQuantity, target: group.targetQuantity, unit: t(`unit.${group.unit}` as TranslationKey) })}</AppText>
          <AppText className="text-xs text-gray-600">{t('buyer.groups.participants', { count: group.participantCount, max: group.maxParticipants })}</AppText>
          {group.myParticipant ? (
            <AppText className="text-xs text-green-700">{t('buyer.groups.joinedQty', { qty: group.myParticipant.quantity, unit: t(`unit.${group.unit}` as TranslationKey) })}</AppText>
          ) : null}
          {group.failureReason ? (
            <AppText variant="error" className="mt-1">{t(`buyer.groups.failure.${group.failureReason}` as TranslationKey)}</AppText>
          ) : null}
        </Card>

        {group.status === 'open' && !group.myParticipant ? (
          <Button label={t('buyer.groups.join')} onPress={() => void onJoin()} loading={joining} disabled={joining} />
        ) : null}
        {group.status === 'open' && group.myParticipant ? (
          <Button variant="outline" label={t('buyer.groups.leave')} loading={leaving} onPress={() => setLeaveOpen(true)} disabled={leaving} />
        ) : null}

        <View className="flex-row flex-wrap gap-2">
          <Button label={t('buyer.groups.browseMarket')} variant="outline" onPress={() => router.push('/buyer' as never)} />
          <Button label={t('buyer.groups.viewDeals')} variant="outline" onPress={() => router.push('/buyer/deals' as never)} />
        </View>
      </>
    );
  };

  return (
    <Screen>
      <DashboardHeader />
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load({ refresh: true })} />} contentContainerStyle={{ paddingBottom: 32 }}>
        <View className="mx-auto w-full max-w-5xl gap-4 px-4 py-6 sm:px-6">
          <View className="flex-row flex-wrap items-start justify-between gap-4">
            <View className="min-w-[220px] flex-1 gap-1.5">
              <NavigationBackButton fallbackHref="/buyer/groups" />
              <AppText variant="pageTitle">{title}</AppText>
            </View>
            {action}
          </View>
          {body()}
        </View>
      </ScrollView>

      <ConfirmDialog
        visible={leaveOpen}
        title={t('buyer.groups.leaveConfirmTitle')}
        message={t('buyer.groups.leaveConfirmMessage')}
        confirmLabel={t('buyer.groups.leave')}
        loading={leaving}
        onConfirm={() => void onLeave()}
        onCancel={() => setLeaveOpen(false)}
      />
      <Toast visible={toast !== null} message={toast?.message ?? null} tone={toast?.tone ?? 'success'} onDismiss={() => setToast(null)} />
    </Screen>
  );
}
