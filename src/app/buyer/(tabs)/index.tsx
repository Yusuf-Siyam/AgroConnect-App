import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';

import { BuyerPage } from '@/components/buyer/BuyerPage';
import { FilterSheet } from '@/components/buyer/FilterSheet';
import { ProductCard } from '@/components/buyer/ProductCard';
import { AutoSuggestField } from '@/components/common/AutoSuggestField';
import { Button } from '@/components/common/Button';
import { Skeleton } from '@/components/common/Skeleton';
import { StateView } from '@/components/common/StateView';
import { Stitch } from '@/components/common/Stitch';
import { AppText } from '@/components/common/AppText';
import { AGRO_SUGGESTIONS } from '@/constants/agroSuggestions';
import { buyerApiErrorKey } from '@/features/buyer/errorMessages';
import { listCategories, listMarketplaceProducts } from '@/features/buyer/marketplaceService';
import {
  DEFAULT_MARKETPLACE_FILTERS,
  type MarketplaceFilters,
} from '@/features/buyer/types';
import { useTranslation } from '@/i18n';
import { fontFamilies, theme } from '@/theme';

export default function MarketplaceScreen() {
  const { t, locale } = useTranslation();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const [filters, setFilters] = useState<MarketplaceFilters>({
    ...DEFAULT_MARKETPLACE_FILTERS,
    offset: 0,
  });
  const [searchInput, setSearchInput] = useState('');
  const [filtersVisible, setFiltersVisible] = useState(false);

  const categories = useQuery({ queryKey: ['buyer', 'categories'], queryFn: listCategories });
  const products = useInfiniteQuery({
    queryKey: ['buyer', 'marketplace', filters],
    queryFn: ({ pageParam }) => listMarketplaceProducts({ ...filters, offset: pageParam }),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      last.offset + last.limit < last.total ? last.offset + last.limit : undefined,
  });

  const items = products.data?.pages.flatMap((page) => page.items) ?? [];
  const categoryItems = categories.data?.items ?? [];

  const update = (changes: Partial<MarketplaceFilters>) =>
    setFilters((current) => ({ ...current, ...changes }));

  return (
    <BuyerPage
      title={t('buyer.marketplace.title')}
      subtitle={t('buyer.marketplace.subtitle')}
    >
      <View className="gap-4">
        <View className="overflow-hidden rounded-section border border-neel bg-neel px-5 py-5 sm:px-6">
          <View className="gap-4">
            <View className="gap-2">
              <AppText style={{ fontFamily: fontFamilies.anek.bold, fontSize: 28, lineHeight: 38, color: '#FFFFFF' }}>
                {t('buyer.marketplace.title')}
              </AppText>
              <AppText style={{ fontFamily: fontFamilies.hind.regular, fontSize: 15, lineHeight: 24, color: '#D9DEEE' }}>
                {t('buyer.marketplace.subtitle')}
              </AppText>
            </View>
            <Stitch count={isDesktop ? 18 : 12} color="#E3ADEB" />
            <View className="flex-row flex-wrap items-end gap-2">
              <View className="min-w-[220px] flex-1">
                <AutoSuggestField
                  label={t('common.search')}
                  placeholder={t('buyer.marketplace.searchPlaceholder')}
                  value={searchInput}
                  onChangeText={setSearchInput}
                  items={AGRO_SUGGESTIONS}
                  quickLimit={6}
                />
              </View>
              <Button
                label={t('common.search')}
                onPress={() => update({ search: searchInput.trim() || undefined, offset: 0 })}
              />
              <Button
                label={t('buyer.marketplace.filterAction')}
                variant="outline"
                onPress={() => setFiltersVisible(true)}
              />
            </View>
            <View className="flex-row flex-wrap gap-2">
              <Link href={'/buyer/deals' as never} asChild>
                <Pressable accessibilityRole="link" className="min-h-[44px] rounded-full border px-4 py-2.5 active:opacity-85" style={{ borderColor: 'rgba(227,173,235,0.45)', backgroundColor: 'rgba(227,173,235,0.12)' }}>
                  <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 14, lineHeight: 22, color: '#E3ADEB' }}>{t('buyer.tab.deals')}</AppText>
                </Pressable>
              </Link>
              <Link href={'/buyer/groups' as never} asChild>
                <Pressable accessibilityRole="link" className="min-h-[44px] rounded-full border px-4 py-2.5 active:opacity-85" style={{ borderColor: 'rgba(227,173,235,0.45)', backgroundColor: 'rgba(227,173,235,0.12)' }}>
                  <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 14, lineHeight: 22, color: '#E3ADEB' }}>{t('buyer.tab.groups')}</AppText>
                </Pressable>
              </Link>
            </View>
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row gap-2 pb-1">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('buyer.marketplace.categoryAll')}
              onPress={() => update({ category: undefined, offset: 0 })}
              className="min-h-[44px] rounded-full border px-4 py-2.5"
              style={{ backgroundColor: filters.category === undefined ? theme.colors.primary : theme.colors.surface, borderColor: filters.category === undefined ? theme.colors.primary : theme.colors.line }}
            >
              <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 14, lineHeight: 22, color: filters.category === undefined ? '#FFFFFF' : theme.colors.neel }}>{t('buyer.marketplace.categoryAll')}</AppText>
            </Pressable>
            {categoryItems.map((category) => {
              const active = filters.category === category.id;
              return (
                <Pressable
                  key={category.id}
                  accessibilityRole="button"
                  accessibilityLabel={category.name[locale]}
                  onPress={() => update({ category: category.id, offset: 0 })}
                  className="min-h-[44px] rounded-full border px-4 py-2.5"
                  style={{ backgroundColor: active ? theme.colors.primary : theme.colors.surface, borderColor: active ? theme.colors.primary : theme.colors.line }}
                >
                  <AppText style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 14, lineHeight: 22, color: active ? '#FFFFFF' : theme.colors.neel }}>{category.name[locale]}</AppText>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        {products.isPending ? (
          <View className="flex-row flex-wrap gap-3">
            <Skeleton height={260} width={isDesktop ? '23%' : '48%'} />
            <Skeleton height={260} width={isDesktop ? '23%' : '48%'} />
            <Skeleton height={260} width={isDesktop ? '23%' : '48%'} />
            <Skeleton height={260} width={isDesktop ? '23%' : '48%'} />
          </View>
        ) : null}
        {products.isError ? (
          <StateView
            state="error"
            message={t(
              buyerApiErrorKey((products.error as { code?: string }).code),
            )}
            onRetry={() => void products.refetch()}
          />
        ) : null}
        {!products.isPending && !products.isError && items.length === 0 ? (
          <StateView
            state="empty"
            title={t('buyer.marketplace.emptyTitle')}
            message={t('buyer.marketplace.emptyMessage')}
          />
        ) : null}

        <View className="flex-row flex-wrap gap-3">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </View>

        {products.hasNextPage ? (
          <Button
            label={t('common.loadMore')}
            variant="outline"
            loading={products.isFetchingNextPage}
            onPress={() => void products.fetchNextPage()}
          />
        ) : null}
      </View>

      {filtersVisible ? (
        <FilterSheet
          categories={categoryItems}
          filters={filters}
          onApply={update}
          onClose={() => setFiltersVisible(false)}
        />
      ) : null}
    </BuyerPage>
  );
}
