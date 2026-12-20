import { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useRouter } from 'expo-router';

import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Screen } from '@/components/common/Screen';
import { Skeleton } from '@/components/common/Skeleton';
import { StateView } from '@/components/common/StateView';
import { StatusBadge } from '@/components/common/StatusBadge';
import { DashboardHeader } from '@/components/navigation/DashboardHeader';
import { NavigationBackButton } from '@/components/navigation/NavigationBackButton';
import { buyerApiErrorKey } from '@/features/buyer/errorMessages';
import { listGroupPurchases, type GroupPurchase, type GroupPurchaseList } from '@/features/buyer/groupService';
import { getMarketplaceProduct } from '@/features/buyer/marketplaceService';
import { useTranslation, type TranslationKey } from '@/i18n';
import { formatDateTime, formatMoney } from '@/utils/units';

const PAGE_SIZE = 20;
type Filter = 'open' | 'joined' | 'all';
type ProductPreview = { name: { bn: string; en: string }; imageUrl?: string; regularPrice: number };

export default function BuyerGroupsScreen() {
  const { t, locale } = useTranslation();
  const router = useRouter();
  const [items, setItems] = useState<GroupPurchase[]>([]);
  const [list, setList] = useState<GroupPurchaseList | null>(null);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<TranslationKey | null>(null);
  const [filter, setFilter] = useState<Filter>('open');
  const [previews, setPreviews] = useState<Record<string, ProductPreview>>({});

  const load = useCallback(async (nextOffset: number, options: { refresh?: boolean } = {}) => {
    const reset = options.refresh === true || nextOffset === 0;
    if (reset && options.refresh) setRefreshing(true);
    else if (reset) setLoading(true);
    else setLoadingMore(true);
    try {
      const next = await listGroupPurchases({ limit: PAGE_SIZE, offset: nextOffset });
      setItems((current) => (reset ? next.items : [...current, ...next.items]));
      setList(next);
      setOffset(nextOffset + next.items.length);
      setError(null);
    } catch (loadError) {
      setError(buyerApiErrorKey((loadError as { code?: string }).code));
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    void load(0);
  }, [load]);

  useEffect(() => {
    const missing = [...new Set(items.map((i) => i.productId))].filter((id) => !previews[id]);
    if (missing.length === 0) return;
    let active = true;
    void (async () => {
      const entries = await Promise.all(
        missing.slice(0, 10).map(async (productId) => {
          try {
            const product = await getMarketplaceProduct(productId);
            return [productId, { name: product.name, imageUrl: product.images?.[0], regularPrice: product.price }] as const;
          } catch {
            return null;
          }
        }),
      );
      if (!active) return;
      const next: Record<string, ProductPreview> = {};
      for (const entry of entries) {
        if (entry) next[entry[0]] = entry[1];
      }
      if (Object.keys(next).length > 0) setPreviews((current) => ({ ...current, ...next }));
    })();
    return () => {
      active = false;
    };
  }, [items, previews]);

  const visible = useMemo(() => {
    if (filter === 'joined') return items.filter((i) => i.myParticipant?.status === 'joined');
    if (filter === 'open') return items.filter((i) => i.status === 'open');
    return items;
  }, [items, filter]);

  const empty = (() => {
    if (filter === 'open') return { title: t('buyer.groups.emptyOpenTitle'), message: t('buyer.groups.emptyOpenMessage') };
    if (filter === 'joined') return { title: t('buyer.groups.emptyJoinedTitle'), message: t('buyer.groups.emptyJoinedMessage') };
    return { title: t('buyer.groups.emptyAllTitle'), message: t('buyer.groups.emptyAllMessage') };
  })();

  return (
    <Screen>
      <DashboardHeader />
      <ScrollView
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(0, { refresh: true })} />}
        contentContainerStyle={{ paddingBottom: 32 }}
      >
        <View className="mx-auto w-full max-w-5xl gap-4 px-4 py-6 sm:px-6">
          <View className="flex-row flex-wrap items-start justify-between gap-4">
            <View className="min-w-[220px] flex-1 gap-1.5">
              <NavigationBackButton fallbackHref="/buyer" />
              <AppText variant="pageTitle">{t('buyer.groups.title')}</AppText>
              <AppText variant="subtitle">{t('buyer.groups.subtitle')}</AppText>
            </View>
            <Button label={t('buyer.groups.refresh')} variant="outline" onPress={() => void load(0, { refresh: true })} loading={refreshing} />
          </View>

          <Card className="gap-2">
            <AppText variant="label">{t('buyer.groups.howTitle')}</AppText>
            <AppText variant="caption">{t('buyer.groups.howStep1')}</AppText>
            <AppText variant="caption">{t('buyer.groups.howStep2')}</AppText>
            <AppText variant="caption">{t('buyer.groups.howStep3')}</AppText>
          </Card>

          <View className="flex-row flex-wrap gap-2">
            {(['open', 'joined', 'all'] as Filter[]).map((value) => (
              <Button
                key={value}
                label={t(value === 'open' ? 'buyer.groups.filterOpen' : value === 'joined' ? 'buyer.groups.filterJoined' : 'buyer.groups.filterAll')}
                variant={filter === value ? 'primary' : 'outline'}
                onPress={() => setFilter(value)}
              />
            ))}
          </View>

          {error ? (
            <StateView
              state="error"
              title={t('buyer.groups.loadErrorTitle')}
              message={t(error)}
              onRetry={() => void load(0, { refresh: true })}
            />
          ) : null}

          {loading ? (
            <View className="gap-2">
              <Skeleton height={140} />
              <Skeleton height={140} />
            </View>
          ) : null}

          {!loading && !error && visible.length === 0 ? (
            <View className="gap-3">
              <StateView state="empty" title={empty.title} message={empty.message} />
              <View className="flex-row flex-wrap justify-center gap-2">
                <Button label={t('buyer.groups.browseMarket')} onPress={() => router.push('/buyer' as never)} />
                <Button label={t('buyer.groups.viewDeals')} variant="outline" onPress={() => router.push('/buyer/deals' as never)} />
                <Button label={t('buyer.groups.refresh')} variant="outline" onPress={() => void load(0, { refresh: true })} />
              </View>
            </View>
          ) : null}

          {visible.map((item) => {
            const progress = item.targetQuantity > 0 ? Math.min(1, item.committedQuantity / item.targetQuantity) : 0;
            const preview = previews[item.productId];
            const name = preview ? (locale === 'bn' ? preview.name.bn || preview.name.en : preview.name.en || preview.name.bn) : t('buyer.groups.productUnknown');
            const regular = preview?.regularPrice;
            const groupPrice = typeof regular === 'number' ? Math.round(regular * (1 - item.discountPercent / 100) * 100) / 100 : undefined;
            const savings = typeof regular === 'number' && typeof groupPrice === 'number' ? Math.max(0, regular - groupPrice) : undefined;
            return (
              <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={t('buyer.groups.viewAction')} onPress={() => router.push(`/buyer/groups/${item.id}` as never)}>
                <Card className="gap-3">
                  <View className="flex-row gap-3">
                    {preview?.imageUrl ? (
                      <Image source={{ uri: preview.imageUrl }} style={{ width: 72, height: 72, borderRadius: 12, backgroundColor: '#e5e7eb' }} />
                    ) : (
                      <View style={{ width: 72, height: 72, borderRadius: 12, backgroundColor: '#e5e7eb' }} className="items-center justify-center">
                        <AppText variant="caption">{t('common.noImage')}</AppText>
                      </View>
                    )}
                    <View className="flex-1 gap-1">
                      <View className="flex-row items-start justify-between gap-2">
                        <AppText className="flex-1 font-semibold">{name}</AppText>
                        <StatusBadge status={item.status} kind="group" />
                      </View>
                      <AppText variant="caption">{t('buyer.groups.discount', { percent: item.discountPercent })}</AppText>
                      {typeof regular === 'number' && typeof groupPrice === 'number' ? (
                        <View className="gap-0.5">
                          <AppText variant="caption">{t('buyer.groups.regularPrice')}: {formatMoney(regular, locale, t('common.currency'))}</AppText>
                          <AppText variant="label">{t('buyer.groups.groupPrice')}: {formatMoney(groupPrice, locale, t('common.currency'))}</AppText>
                          <AppText variant="caption" className="text-primary-dark">{t('buyer.groups.savings')}: {formatMoney(savings ?? 0, locale, t('common.currency'))}</AppText>
                        </View>
                      ) : null}
                    </View>
                  </View>

                  <View className="h-2 overflow-hidden rounded-full bg-gray-200">
                    <View className="h-2 bg-primary-600" style={{ width: `${progress * 100}%` }} />
                  </View>
                  <AppText className="text-xs text-gray-600">
                    {t('buyer.groups.progress', { committed: item.committedQuantity, target: item.targetQuantity, unit: t(`unit.${item.unit}` as TranslationKey) })}
                  </AppText>
                  <AppText className="text-xs text-gray-500">
                    {t('buyer.groups.deadline', { date: formatDateTime(item.deadline, locale, { dateOnly: true }) || t('common.notAvailable') })}
                  </AppText>
                  <AppText className="text-xs text-gray-600">{t('buyer.groups.participants', { count: item.participantCount, max: item.maxParticipants })}</AppText>
                  {item.myParticipant?.status === 'joined' ? (
                    <AppText className="text-xs text-green-700">{t('buyer.groups.joinedQty', { qty: item.myParticipant.quantity, unit: t(`unit.${item.unit}` as TranslationKey) })}</AppText>
                  ) : null}
                  <Button label={t('buyer.groups.viewAction')} variant="outline" onPress={() => router.push(`/buyer/groups/${item.id}` as never)} />
                </Card>
              </Pressable>
            );
          })}

          {list && items.length < list.total && !loading ? (
            <Button variant="outline" label={t('common.loadMore')} onPress={() => void load(offset)} loading={loadingMore} disabled={loadingMore} />
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
}
