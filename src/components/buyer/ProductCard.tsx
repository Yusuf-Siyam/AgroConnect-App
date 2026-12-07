import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Image, Pressable, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Card } from '@/components/common/Card';
import { PriceTag } from '@/components/common/PriceTag';
import type { TranslationKey } from '@/i18n';
import { useTranslation } from '@/i18n';
import type { Product } from '@/features/farmer/types';
import { theme } from '@/theme';

export function ProductCard({ product }: { product: Product }) {
  const { t, locale } = useTranslation();
  const image = product.images[0];
  const rating = product.ratingSummary ?? { average: 0, count: 0 };

  return (
    <Card className="min-w-[160px] max-w-full flex-1 basis-[47%] gap-3 p-3 sm:basis-[31%] lg:basis-[23%]">
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          router.push({ pathname: '/buyer/product/[id]', params: { id: product.id } })
        }
        className="gap-3"
      >
        <View className="aspect-square items-center justify-center overflow-hidden rounded-2xl border border-line-soft bg-surface-muted">
          {image ? (
            <Image source={{ uri: image }} className="h-full w-full" resizeMode="cover" />
          ) : (
            <View className="items-center gap-2">
              <Ionicons name="image-outline" size={28} color={theme.colors.muted} />
              <AppText variant="caption">{t('common.noImage')}</AppText>
            </View>
          )}
        </View>
        <View className="gap-1.5">
          <View className="self-start rounded-full bg-primary-soft px-2.5 py-1">
            <AppText variant="caption" className="font-semibold text-primary-dark">
              {t(`category.${product.category}` as TranslationKey)}
            </AppText>
          </View>
          <AppText className="font-semibold text-ink" numberOfLines={2}>
            {locale === 'bn' ? product.name.bn : product.name.en}
          </AppText>
          <PriceTag amount={product.price} unit={product.unit} variant="label" className="text-primary-dark" />
          {product.emergency ? (
            <View className="self-start rounded-full bg-warning-soft px-2.5 py-1">
              <AppText variant="caption" className="font-semibold text-warning">
                {t('buyer.deals.discount', { value: product.emergency.discountPercent })}
              </AppText>
            </View>
          ) : null}
          <AppText variant="caption">
            {t('buyer.product.stockCount', { count: product.stock })} · {t('common.rating')} {rating.average.toFixed(1)} ({rating.count})
          </AppText>
        </View>
      </Pressable>
    </Card>
  );
}
