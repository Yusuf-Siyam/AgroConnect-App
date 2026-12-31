import { Image, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Stitch } from '@/components/common/Stitch';
import { useTranslation, type TranslationKey } from '@/i18n';
import type { Product } from '@/features/farmer/types';
import { cropBands, fontFamilies, theme } from '@/theme';
import { formatMoney, formatNumber } from '@/utils/units';

function bandForCategory(category: string): string {
  const c = category.toLowerCase();
  if (/(grain|rice|wheat|corn|maize|paddy|dal|lentil)/.test(c)) return cropBands.grain;
  if (/(vegetable|veg|potato|tomato|brinjal|eggplant|gourd|leaf|spinach)/.test(c)) return cropBands.vegetable;
  if (/(fruit|mango|banana|jackfruit|guava|apple)/.test(c)) return cropBands.fruit;
  if (/(spice|chili|pepper|turmeric|ginger|garlic|onion)/.test(c)) return cropBands.spice;
  if (/(fish|shrimp|prawn)/.test(c)) return cropBands.fish;
  return cropBands.other;
}

export function ProductCard({
  product,
  onEdit,
  onDelete,
}: {
  product: Product;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const { t, locale } = useTranslation();
  const lowStock = product.stock > 0 && product.stock <= product.lowStockThreshold;
  const name = locale === 'bn' ? product.name.bn : product.name.en;
  const band = bandForCategory(product.category);

  return (
    <Card className="gap-4 p-0 overflow-hidden">
      <View className="flex-row gap-0">
        <View style={{ width: 112, backgroundColor: '#F6F8F5' }}>
          {product.images[0] ? (
            <Image source={{ uri: product.images[0] }} className="h-full min-h-[140px] w-full" resizeMode="cover" />
          ) : (
            <View className="min-h-[140px] flex-1 items-center justify-center border-r border-line bg-surface-muted">
              <AppText variant="caption">{t('common.noImage')}</AppText>
            </View>
          )}
          <View style={{ height: 4, backgroundColor: band }} />
        </View>

        <View className="flex-1 gap-3 p-4">
          <View className="flex-row flex-wrap items-start justify-between gap-2">
            <View className="flex-1 gap-1">
              <AppText style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 18, lineHeight: 28, color: theme.colors.neel }}>
                {name}
              </AppText>
              <AppText variant="caption">
                {t(`category.${product.category}` as TranslationKey)} · {t(`unit.${product.unit}` as TranslationKey)}
              </AppText>
            </View>
            <StatusBadge status={product.status} kind="product" />
          </View>

          <Stitch count={10} color="#D3DAD3" length={6} gap={4} />

          <AppText style={{ fontFamily: fontFamilies.anek.bold, fontSize: 22, lineHeight: 32, color: theme.colors.neel }}>
            {formatMoney(product.price, locale, t('common.currency'))}
          </AppText>

          <View className="flex-row flex-wrap gap-x-4 gap-y-1">
            <AppText variant="caption">
              {t('common.stock')}: {formatNumber(product.stock, locale)}
            </AppText>
            <AppText variant="caption">
              {t('common.minOrderQty')}: {formatNumber(product.minOrderQty, locale)}
            </AppText>
          </View>
          {lowStock ? <AppText variant="error">{t('farmer.dashboard.lowStock')}</AppText> : null}

          <View className="flex-row flex-wrap gap-2 pt-1">
            <View className="min-w-[120px] flex-1">
              <Button label={t('common.edit')} onPress={onEdit} variant="outline" />
            </View>
            <View className="min-w-[120px] flex-1">
              <Button label={t('common.delete')} onPress={onDelete} variant="danger" />
            </View>
          </View>
        </View>
      </View>
    </Card>
  );
}
