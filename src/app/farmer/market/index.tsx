import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { AutoSuggestField } from '@/components/common/AutoSuggestField';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { PriceTag } from '@/components/common/PriceTag';
import { SelectField } from '@/components/common/SelectField';
import { StateView } from '@/components/common/StateView';
import { FarmerPage } from '@/components/farmer/FarmerPage';
import {
  BANGLADESH_DISTRICT_SUGGESTIONS,
  CROP_SUGGESTIONS,
} from '@/constants/agroSuggestions';
import { farmerApiErrorKey } from '@/features/farmer/errorMessages';
import {
  getMarketComparison,
  getMyPriceComparison,
  getPriceHistory,
  getPricePrediction,
} from '@/features/farmer/marketService';
import {
  benchmarkKey,
  diffKey,
  positionKey,
  positionTone,
  trendKey,
} from '@/features/farmer/priceComparison';
import {
  predictionReasonKey,
  predictionTrendKey,
} from '@/features/farmer/pricePrediction';
import { listProducts } from '@/features/farmer/productService';
import { useTranslation, type TranslationKey } from '@/i18n';
import { formatDateTime, formatNumber } from '@/utils/units';
import { mergeDynamicSuggestions } from '@/utils/suggestions';

export default function MarketScreen() {
  const { t, locale } = useTranslation();
  const [crop, setCrop] = useState('');
  const [district, setDistrict] = useState('');
  const [filters, setFilters] = useState({ crop: '', district: '' });
  const [selectedProductId, setSelectedProductId] = useState('');

  const history = useInfiniteQuery({
    queryKey: ['farmer', 'market', 'history', filters],
    queryFn: ({ pageParam }) =>
      getPriceHistory({
        crop: filters.crop || undefined,
        district: filters.district || undefined,
        limit: 10,
        offset: pageParam,
      }),
    initialPageParam: 0,
    getNextPageParam: (last) =>
      last.offset + last.limit < last.total ? last.offset + last.limit : undefined,
  });
  const items = history.data?.pages.flatMap((page) => page.items) ?? [];

  const comparison = useQuery({
    queryKey: ['farmer', 'market', 'comparison', filters.crop],
    queryFn: () => getMarketComparison({ crop: filters.crop || undefined }),
  });

  const prediction = useQuery({
    queryKey: ['farmer', 'market', 'prediction', filters.crop, filters.district],
    queryFn: () =>
      getPricePrediction({
        crop: filters.crop,
        district: filters.district,
      }),
    enabled: Boolean(filters.crop && filters.district),
  });

  const products = useQuery({
    queryKey: ['farmer', 'products', 'market-price-check'],
    queryFn: () => listProducts({ limit: 100, offset: 0 }),
  });
  const comparableProducts = (products.data?.items ?? []).filter(
    (product) => !product.deleted && product.status !== 'draft',
  );
  const selectedId =
    selectedProductId && comparableProducts.some((product) => product.id === selectedProductId)
      ? selectedProductId
      : (comparableProducts[0]?.id ?? '');

  const priceCheck = useQuery({
    queryKey: ['farmer', 'market', 'my-comparison', selectedId],
    queryFn: () => getMyPriceComparison(selectedId),
    enabled: Boolean(selectedId),
  });

  const cropSuggestions = useMemo(
    () =>
      mergeDynamicSuggestions(
        CROP_SUGGESTIONS,
        comparison.data?.availableCrops ?? [],
        'crop',
      ),
    [comparison.data?.availableCrops],
  );
  const districtSuggestions = useMemo(
    () =>
      mergeDynamicSuggestions(
        BANGLADESH_DISTRICT_SUGGESTIONS,
        comparison.data?.availableDistricts ?? [],
        'district',
      ),
    [comparison.data?.availableDistricts],
  );

  const perKg = (value: number) =>
    `${formatNumber(value, locale)} ${t('common.currency')} / ${t('unit.kg')}`;

  const priceCheckData = priceCheck.data;
  const benchmarkLabel = priceCheckData ? benchmarkKey(priceCheckData.benchmark) : null;

  return (
    <FarmerPage title={t('farmer.market.title')} subtitle={t('farmer.market.subtitle')}>
      <View className="flex-row gap-3">
        <AutoSuggestField
          className="flex-1"
          label={t('farmer.market.crop')}
          value={crop}
          onChangeText={setCrop}
          placeholder={t('farmer.market.cropPlaceholder')}
          items={cropSuggestions}
        />
        <AutoSuggestField
          className="flex-1"
          label={t('common.district')}
          value={district}
          onChangeText={setDistrict}
          placeholder={t('farmer.market.districtPlaceholder')}
          items={districtSuggestions}
          valueField="en"
        />
      </View>
      <Button
        label={t('farmer.market.searchAction')}
        onPress={() => setFilters({ crop: crop.trim(), district: district.trim() })}
      />

      <Card className="gap-3">
        <View className="gap-1">
          <AppText variant="label">{t('farmer.market.comparison.title')}</AppText>
          <AppText variant="caption">{t('farmer.market.comparison.subtitle')}</AppText>
        </View>

        {comparison.isPending ? <StateView state="loading" /> : null}
        {comparison.isError ? (
          <StateView
            state="error"
            message={t(farmerApiErrorKey((comparison.error as { code?: string }).code))}
            onRetry={() => void comparison.refetch()}
          />
        ) : null}
        {comparison.data && !comparison.data.summary ? (
          <StateView
            state="empty"
            title={t('farmer.market.comparison.emptyTitle')}
            message={t('farmer.market.comparison.emptyMessage')}
          />
        ) : null}

        {comparison.data?.summary ? (
          <>
            <View className="flex-row gap-2">
              {[
                {
                  key: 'highest',
                  label: t('farmer.market.comparison.highest'),
                  value: comparison.data.summary.highest.pricePerKg,
                },
                {
                  key: 'lowest',
                  label: t('farmer.market.comparison.lowest'),
                  value: comparison.data.summary.lowest.pricePerKg,
                },
                {
                  key: 'average',
                  label: t('farmer.market.comparison.average'),
                  value: comparison.data.summary.averagePricePerKg,
                },
              ].map((cell) => (
                <View key={cell.key} className="flex-1 gap-1 rounded-xl bg-canvas p-3">
                  <AppText variant="caption">{cell.label}</AppText>
                  <PriceTag amount={cell.value} unit="kg" variant="label" />
                </View>
              ))}
            </View>

            <AppText variant="caption">
              {t('farmer.market.comparison.districts', {
                count: comparison.data.summary.districtCount,
              })}
            </AppText>

            <View className="gap-2">
              {comparison.data.districts.map((entry) => (
                <View
                  key={`${entry.district}-${entry.date}`}
                  className="gap-1 rounded-xl border border-line p-3"
                >
                  <View className="flex-row items-center justify-between gap-2">
                    <AppText className="font-semibold">{entry.district}</AppText>
                    <PriceTag amount={entry.pricePerKg} unit="kg" variant="label" />
                  </View>
                  <View className="flex-row items-center justify-between gap-2">
                    <AppText variant="caption">{t(trendKey(entry.trend))}</AppText>
                    {entry.previousPricePerKg !== undefined ? (
                      <AppText variant="caption">
                        {t('farmer.market.comparison.previous', {
                          price: perKg(entry.previousPricePerKg),
                        })}
                      </AppText>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          </>
        ) : null}
      </Card>

      <Card className="gap-3">
        <View className="gap-1">
          <AppText variant="label">{t('farmer.market.prediction.title')}</AppText>
          <AppText variant="caption">{t('farmer.market.prediction.subtitle')}</AppText>
        </View>

        {!filters.crop || !filters.district ? (
          <StateView
            state="empty"
            message={t('farmer.market.prediction.missingSelection')}
          />
        ) : null}
        {prediction.isPending ? <StateView state="loading" /> : null}
        {prediction.isError ? (
          <StateView
            state="error"
            message={t(farmerApiErrorKey((prediction.error as { code?: string }).code))}
            onRetry={() => void prediction.refetch()}
          />
        ) : null}
        {prediction.data && !prediction.data.sufficientData ? (
          <StateView
            state="empty"
            message={t(predictionReasonKey(prediction.data.reason))}
          />
        ) : null}

        {prediction.data?.sufficientData ? (
          <View className="gap-3">
            <AppText variant="caption">
              {t('farmer.market.prediction.sampleCount', {
                count: prediction.data.sampleCount,
                date: prediction.data.lastDate
                  ? formatDateTime(prediction.data.lastDate, locale, { dateOnly: true })
                  : '',
              })}
            </AppText>

            <View className="flex-row gap-2">
              <View className="flex-1 gap-1 rounded-xl bg-canvas p-3">
                <AppText variant="caption">
                  {t('farmer.market.prediction.latestObserved')}
                </AppText>
                <PriceTag
                  amount={prediction.data.latestObservedPrice ?? 0}
                  unit={prediction.data.unit}
                  variant="label"
                />
              </View>
              <View className="flex-1 gap-1 rounded-xl bg-canvas p-3">
                <AppText variant="caption">
                  {t('farmer.market.prediction.movingAverage')}
                </AppText>
                <PriceTag
                  amount={prediction.data.movingAverage ?? 0}
                  unit={prediction.data.unit}
                  variant="label"
                />
              </View>
            </View>

            <AppText variant="label">
              {t(predictionTrendKey(prediction.data.trendPerDay))}
            </AppText>

            <View className="gap-2">
              {prediction.data.points.map((point) => (
                <View
                  key={point.date}
                  className="flex-row items-center justify-between gap-2 rounded-xl border border-line p-3"
                >
                  <AppText variant="caption">
                    {formatDateTime(point.date, locale, { dateOnly: true })}
                  </AppText>
                  <AppText variant="caption">
                    {t('farmer.market.prediction.range', {
                      low: formatNumber(point.low, locale),
                      high: formatNumber(point.high, locale),
                      unit: t(`unit.${prediction.data!.unit}` as TranslationKey),
                    })}
                  </AppText>
                </View>
              ))}
            </View>

            <AppText variant="caption">
              {t('farmer.market.prediction.advisory')}
            </AppText>
          </View>
        ) : null}
      </Card>

      <Card className="gap-3">
        <View className="gap-1">
          <AppText variant="label">{t('farmer.market.priceCheck.title')}</AppText>
          <AppText variant="caption">{t('farmer.market.priceCheck.subtitle')}</AppText>
        </View>

        {products.isPending ? <StateView state="loading" /> : null}
        {products.isError ? (
          <StateView
            state="error"
            message={t(farmerApiErrorKey((products.error as { code?: string }).code))}
            onRetry={() => void products.refetch()}
          />
        ) : null}
        {products.data && comparableProducts.length === 0 ? (
          <StateView
            state="empty"
            message={t('farmer.market.priceCheck.noProducts')}
          />
        ) : null}

        {comparableProducts.length > 0 ? (
          <>
            <SelectField
              label={t('farmer.market.priceCheck.selectProduct')}
              value={selectedId}
              options={comparableProducts.map((product) => ({
                value: product.id,
                label: locale === 'bn' ? product.name.bn : product.name.en,
              }))}
              onChange={setSelectedProductId}
            />

            {priceCheck.isPending ? <StateView state="loading" /> : null}
            {priceCheck.isError ? (
              <StateView
                state="error"
                message={t(farmerApiErrorKey((priceCheck.error as { code?: string }).code))}
                onRetry={() => void priceCheck.refetch()}
              />
            ) : null}

            {priceCheckData ? (
              <View className="gap-3">
                <View className="gap-1 rounded-xl bg-canvas p-3">
                  <AppText variant="caption">
                    {t('farmer.market.priceCheck.myPrice')}
                  </AppText>
                  <PriceTag amount={priceCheckData.myPricePerKg} unit="kg" variant="title" />
                </View>

                <View className="gap-1">
                  <AppText
                    variant="label"
                    className={positionTone(priceCheckData.position)}
                  >
                    {t(positionKey(priceCheckData.position))}
                  </AppText>
                  <AppText variant="caption">
                    {t(diffKey(priceCheckData.position), {
                      percent:
                        priceCheckData.diffPercent === null
                          ? ''
                          : formatNumber(Math.abs(priceCheckData.diffPercent), locale),
                    })}
                  </AppText>
                </View>

                {benchmarkLabel ? (
                  <AppText variant="label">{t(benchmarkLabel)}</AppText>
                ) : null}

                {priceCheckData.observedMarket ? (
                  <View className="gap-1">
                    <AppText variant="caption">
                      {t('farmer.market.priceCheck.observedDetail', {
                        count: priceCheckData.observedMarket.sampleCount,
                        date: formatDateTime(priceCheckData.observedMarket.latestDate, locale, {
                          dateOnly: true,
                        }),
                      })}
                    </AppText>
                    <AppText variant="caption">
                      {t('farmer.market.priceCheck.range', {
                        lowest: perKg(priceCheckData.observedMarket.lowestPricePerKg),
                        highest: perKg(priceCheckData.observedMarket.highestPricePerKg),
                      })}
                    </AppText>
                  </View>
                ) : null}

                {priceCheckData.marketplaceAverage ? (
                  <View className="gap-1">
                    <AppText variant="caption">
                      {t('farmer.market.priceCheck.marketplaceDetail', {
                        count: priceCheckData.marketplaceAverage.sampleCount,
                      })}
                    </AppText>
                    <AppText variant="caption">
                      {t('farmer.market.priceCheck.range', {
                        lowest: perKg(priceCheckData.marketplaceAverage.lowestPricePerKg),
                        highest: perKg(priceCheckData.marketplaceAverage.highestPricePerKg),
                      })}
                    </AppText>
                  </View>
                ) : null}

                {priceCheckData.benchmark === null ? (
                  <StateView
                    state="empty"
                    title={t('farmer.market.priceCheck.noBenchmarkTitle')}
                    message={t('farmer.market.priceCheck.noBenchmarkMessage')}
                  />
                ) : null}
              </View>
            ) : null}
          </>
        ) : null}
      </Card>

      <AppText variant="subtitle">{t('farmer.market.history.title')}</AppText>

      {history.isPending ? <StateView state="loading" /> : null}
      {history.isError ? (
        <StateView
          state="error"
          message={t(farmerApiErrorKey((history.error as { code?: string }).code))}
          onRetry={() => void history.refetch()}
        />
      ) : null}
      {!history.isPending && !history.isError && items.length === 0 ? (
        <StateView
          state="empty"
          title={t('farmer.market.emptyTitle')}
          message={t('farmer.market.emptyMessage')}
        />
      ) : null}

      {items.map((point) => (
        <Card key={point.id} className="gap-1">
          <AppText className="font-semibold">
            {point.crop} · {point.district}
          </AppText>
          <PriceTag amount={point.price} unit={point.unit} />
          <AppText variant="caption">
            {point.date} · {point.source}
          </AppText>
        </Card>
      ))}

      {history.hasNextPage ? (
        <Button
          label={t('common.loadMore')}
          variant="outline"
          loading={history.isFetchingNextPage}
          onPress={() => void history.fetchNextPage()}
        />
      ) : null}
    </FarmerPage>
  );
}
