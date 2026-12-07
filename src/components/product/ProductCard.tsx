import { Image, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useTranslation, type TranslationKey } from '@/i18n';
import type { Product } from '@/features/farmer/types';
import { formatMoney } from '@/utils/units';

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

  return (
    <Card className="gap-4">
      <View className="flex-row gap-4">
        {product.images[0] ? (
          <Image source={{ uri: product.images[0] }} className="h-24 w-24 rounded-2xl bg-surface-muted" />
        ) : (
          <View className="h-24 w-24 items-center justify-center rounded-2xl border border-line bg-surface-muted">
            <AppText variant="caption">{t('common.noImage')}</AppText>
          </View>
        )}
        <View className="flex-1 gap-2">
          <View className="flex-row flex-wrap items-start justify-between gap-2">
            <View className="flex-1 gap-1">
              <AppText variant="cardTitle" className="text-ink">
                {locale === 'bn' ? product.name.bn : product.name.en}
              </AppText>
              <AppText variant="caption">
                {t(`category.${product.category}` as TranslationKey)} · {t(`unit.${product.unit}` as TranslationKey)}
              </AppText>
            </View>
            <StatusBadge status={product.status} kind="product" />
          </View>
          <AppText className="font-semibold text-primary-dark tabular-nums">
            {formatMoney(product.price, locale, t('common.currency'))}
          </AppText>
          <View className="flex-row flex-wrap gap-x-4 gap-y-1">
            <AppText variant="caption">
              {t('common.stock')}: {product.stock}
            </AppText>
            <AppText variant="caption">
              {t('common.minOrderQty')}: {product.minOrderQty}
            </AppText>
          </View>
          {lowStock ? <AppText variant="error">{t('farmer.dashboard.lowStock')}</AppText> : null}
        </View>
      </View>
      <View className="flex-row flex-wrap gap-2">
        <View className="min-w-[120px] flex-1">
          <Button label={t('common.edit')} onPress={onEdit} variant="outline" />
        </View>
        <View className="min-w-[120px] flex-1">
          <Button label={t('common.delete')} onPress={onDelete} variant="danger" />
        </View>
      </View>
    </Card>
  );
}
