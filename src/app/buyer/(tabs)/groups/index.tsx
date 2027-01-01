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
import { StitchProgress } from '@/components/common/StitchProgress';
import { buyerApiErrorKey } from '@/features/buyer/errorMessages';
import { listGroupPurchases, type GroupPurchase, type GroupPurchaseList } from '@/features/buyer/groupService';
import { getMarketplaceProduct } from '@/features/buyer/marketplaceService';
import { useTranslation, type TranslationKey } from '@/i18n';
import { fontFamilies, theme } from '@/theme';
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
    <Screen contentClassName="flex-1 min-h-0">
      <ScrollView
        style={{ flex: 1, minHeight: 0 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(0, { refresh: true })} />}
        contentContainerStyle={{ flexGrow: 1, paddingBottom: 96 }}
      >
        <View className="mx-auto w-full max-w-6xl gap-5 px-6 py-6 lg:px-8">
          <View className="flex-row flex-wrap items-start justify-between gap-4">
            <View className="min-w-[220px] flex-1 gap-1.5">
              <AppText variant="pageTitle">{t('buyer.groups.title')}</AppText>
              <AppText variant="subtitle">{t('buyer.groups.subtitle')}</AppText>
            </View>
            <View className="self-start">
              <Button label={t('buyer.groups.refresh')} variant="outline" onPress={() => void load(0, { refresh: true })} loading={refreshing} />
            </View>
          </View>

          <Card className="gap-2">
            <AppText variant="label">{t('buyer.groups.howTitle')}</AppText>
            <AppText variant="caption">{t('buyer.groups.howStep1')}</AppText>
            <AppText variant="caption">{t('buyer.groups.howStep2')}</AppText>
            <AppText variant="caption">{t('buyer.groups.howStep3')}</AppText>
          </Card>

          <View className="self-start flex-row rounded-full border border-line bg-surface p-1">
            {(['open', 'joined', 'all'] as Filter[]).map((value) => {
              const active = filter === value;
              return (
                <Pressable
                  key={value}
                  accessibilityRole="button"
                  accessibilityLabel={t(value === 'open' ? 'buyer.groups.filterOpen' : value === 'joined' ? 'buyer.groups.filterJoined' : 'buyer.groups.filterAll')}
                  onPress={() => setFilter(value)}
                  className="min-h-[44px] justify-center rounded-full px-4 py-2"
                  style={{ backgroundColor: active ? theme.colors.primary : 'transparent' }}
                >
                  <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 14, lineHeight: 22, color: active ? '#FFFFFF' : theme.colors.neel }}>
                    {t(value === 'open' ? 'buyer.groups.filterOpen' : value === 'joined' ? 'buyer.groups.filterJoined' : 'buyer.groups.filterAll')}
                  </AppText>
                </Pressable>
              );
            })}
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
            <View className="gap-3">
              <Skeleton height={180} />
              <Skeleton height={180} />
            </View>
          ) : null}

          {!loading && !error && visible.length === 0 ? (
            <View className="gap-3">
              <StateView state="empty" title={empty.title} message={empty.message} />
              <View className="flex-row flex-wrap justify-center gap-2">
                <Button label={t('buyer.groups.browseMarket')} onPress={() => router.push('/buyer' as never)} />
                <Button label={t('buyer.groups.viewDeals')} variant="outline" onPress={() => router.push('/buyer/deals' as never)} />
              </View>
            </View>
          ) : null}

          {visible.map((item) => {
            const preview = previews[item.productId];
            const name = preview ? (locale === 'bn' ? preview.name.bn || preview.name.en : preview.name.en || preview.name.bn) : t('buyer.groups.productUnknown');
            const regular = preview?.regularPrice;
            const groupPrice = typeof regular === 'number' ? Math.round(regular * (1 - item.discountPercent / 100) * 100) / 100 : undefined;
            const savings = typeof regular === 'number' && typeof groupPrice === 'number' ? Math.max(0, regular - groupPrice) : undefined;
            return (
              <View key={item.id} className="rounded-card border border-line bg-surface p-4">
                <View className="gap-4">
                  <View className="flex-row gap-3">
                    {preview?.imageUrl ? (
                      <Image source={{ uri: preview.imageUrl }} style={{ width: 84, height: 84, borderRadius: 12, backgroundColor: theme.colors.surfaceMuted }} />
                    ) : (
                      <View style={{ width: 84, height: 84, borderRadius: 12, backgroundColor: theme.colors.surfaceMuted, borderWidth: 1, borderColor: theme.colors.line }} className="items-center justify-center">
                        <AppText variant="caption">{t('common.noImage')}</AppText>
                      </View>
                    )}
                    <View className="min-w-0 flex-1 gap-1.5">
                      <View className="flex-row flex-wrap items-start justify-between gap-2">
                        <AppText style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 20, lineHeight: 30, color: theme.colors.neel, flex: 1 }}>{name}</AppText>
                        <StatusBadge status={item.status} kind="group" />
                      </View>
                      <AppText variant="caption">{t('buyer.groups.discount', { percent: item.discountPercent })}</AppText>
                      {typeof regular === 'number' && typeof groupPrice === 'number' ? (
                        <View className="gap-0.5">
                          <AppText variant="caption">{t('buyer.groups.regularPrice')}: {formatMoney(regular, locale, t('common.currency'))}</AppText>
                          <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 15, lineHeight: 24, color: theme.colors.neel }}>{t('buyer.groups.groupPrice')}: {formatMoney(groupPrice, locale, t('common.currency'))}</AppText>
                          <AppText variant="caption">{t('buyer.groups.savings')}: {formatMoney(savings ?? 0, locale, t('common.currency'))}</AppText>
                        </View>
                      ) : null}
                    </View>
                  </View>

                  <View className="gap-2">
                    <AppText variant="caption">
                      {t('buyer.groups.progress', { committed: item.committedQuantity, target: item.targetQuantity, unit: t(`unit.${item.unit}` as TranslationKey) })}
                    </AppText>
                    <StitchProgress current={item.committedQuantity} target={item.targetQuantity} color={theme.colors.primary} />
                  </View>

                  <View className="flex-row flex-wrap gap-x-4 gap-y-1">
                    <AppText variant="caption">
                      {t('buyer.groups.deadline', { date: formatDateTime(item.deadline, locale, { dateOnly: true }) || t('common.notAvailable') })}
                    </AppText>
                    <AppText variant="caption">{t('buyer.groups.participants', { count: item.participantCount, max: item.maxParticipants })}</AppText>
                  </View>

                  {item.myParticipant?.status === 'joined' ? (
                    <View className="self-start rounded-full px-3 py-1.5" style={{ backgroundColor: '#E3F1E9', borderWidth: 1, borderColor: '#CBE3D6' }}>
                      <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 13, lineHeight: 20, color: theme.colors.primaryDark }}>
                        {t('buyer.groups.joinedQty', { qty: item.myParticipant.quantity, unit: t(`unit.${item.unit}` as TranslationKey) })}
                      </AppText>
                    </View>
                  ) : null}

                  <View className="self-start min-w-[160px]">
                    <Button label={t('buyer.groups.viewAction')} variant="outline" onPress={() => router.push(`/buyer/groups/${item.id}` as never)} />
                  </View>
                </View>
              </View>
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
