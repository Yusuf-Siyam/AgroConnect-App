import { Ionicons } from '@expo/vector-icons';
import { Image, Pressable, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { DealTimer } from '@/components/common/DealTimer';
import { Stitch } from '@/components/common/Stitch';
import type { Product } from '@/features/farmer/types';
import type { TranslationKey } from '@/i18n';
import { useTranslation } from '@/i18n';
import { fontFamilies, theme, cropBands } from '@/theme';
import { formatMoney, formatNumber } from '@/utils/units';

type Props = {
  product: Product;
  onPress: () => void;
  /** Optional action area rendered below content (must not be wrapped by onPress). */
  action?: React.ReactNode;
  showEmergencyTimer?: boolean;
};

function bandForCategory(category: string): string {
  const c = category.toLowerCase();
  if (/(grain|rice|wheat|corn|maize|paddy|dal|lentil)/.test(c)) return cropBands.grain;
  if (/(vegetable|veg|potato|tomato|brinjal|eggplant|gourd|leaf|spinach)/.test(c)) return cropBands.vegetable;
  if (/(fruit|mango|banana|jackfruit|guava|apple)/.test(c)) return cropBands.fruit;
  if (/(spice|chili|pepper|turmeric|ginger|garlic|onion)/.test(c)) return cropBands.spice;
  if (/(fish|shrimp|prawn)/.test(c)) return cropBands.fish;
  return cropBands.other;
}

/**
 * Product listing styled as a sack tag.
 * Outer container is a View (not Pressable) so action buttons can be siblings safely.
 */
export function LotCard({ product, onPress, action, showEmergencyTimer = true }: Props) {
  const { t, locale } = useTranslation();
  const image = product.images[0];
  const name = locale === 'bn' ? product.name.bn : product.name.en;
  const band = bandForCategory(product.category);
  const emergency = product.emergency;
  const displayPrice = emergency?.discountedPrice ?? product.price;

  return (
    <View className="min-w-[160px] max-w-full flex-1 basis-[47%] overflow-hidden rounded-card border border-line bg-surface sm:basis-[31%] lg:basis-[23%]">
      <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={onPress} className="active:opacity-90">
        <View className="aspect-[4/3.8] overflow-hidden bg-surface-muted">
          {image ? (
            <Image source={{ uri: image }} className="h-full w-full" resizeMode="cover" />
          ) : (
            <View className="flex-1 items-center justify-center gap-2">
              <Ionicons name="image-outline" size={28} color={theme.colors.subtle} />
              <AppText variant="caption">{t('common.noImage')}</AppText>
            </View>
          )}
          {/* crop-category band */}
          <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, backgroundColor: band }} />
          {/* punched eyelet */}
          <View
            style={{
              position: 'absolute',
              top: 10,
              alignSelf: 'center',
              width: 14,
              height: 14,
              borderRadius: 7,
              backgroundColor: theme.colors.kapor,
              borderWidth: 1.5,
              borderColor: '#C8CEC4',
            }}
          />
        </View>

        <View className="gap-2 px-3 pb-3 pt-3">
          <View className="items-center">
            <Stitch count={10} color="#C9D1C8" length={6} gap={4} />
          </View>

          <View className="gap-1">
            <View className="self-start rounded-full px-2.5 py-1" style={{ backgroundColor: '#F0F2EF' }}>
              <AppText style={{ fontFamily: fontFamilies.hind.medium, fontSize: 11, lineHeight: 16, color: theme.colors.muted }}>
                {t(`category.${product.category}` as TranslationKey)}
              </AppText>
            </View>
            <AppText numberOfLines={2} style={{ fontFamily: fontFamilies.hind.semibold, fontSize: 15, lineHeight: 24, color: theme.colors.neel }}>
              {name}
            </AppText>
          </View>

          <View className="gap-0.5">
            <AppText style={{ fontFamily: fontFamilies.anek.bold, fontSize: 22, lineHeight: 32, color: theme.colors.neel }}>
              {formatMoney(displayPrice, locale, t('common.currency'))}
              <AppText style={{ fontFamily: fontFamilies.hind.regular, fontSize: 13, lineHeight: 20, color: theme.colors.subtle }}>
                {' '}/ {t(`unit.${product.unit}` as TranslationKey)}
              </AppText>
            </AppText>
            {emergency ? (
              <AppText style={{ fontFamily: fontFamilies.hind.regular, fontSize: 13, lineHeight: 20, color: theme.colors.subtle, textDecorationLine: 'line-through' }}>
                {formatMoney(product.price, locale, t('common.currency'))}
              </AppText>
            ) : null}
          </View>

          <View className="flex-row flex-wrap gap-x-3 gap-y-1">
            <AppText variant="caption">
              {t('common.minOrderQty')}: {formatNumber(product.minOrderQty, locale)}
            </AppText>
            <AppText variant="caption">
              {t('common.stock')}: {formatNumber(product.stock, locale)}
            </AppText>
          </View>

          {showEmergencyTimer && emergency ? (
            <DealTimer expiresAt={emergency.expiresAt} discountPercent={emergency.discountPercent} compact />
          ) : null}
        </View>
      </Pressable>

      {action ? <View className="px-3 pb-3">{action}</View> : null}
    </View>
  );
}
