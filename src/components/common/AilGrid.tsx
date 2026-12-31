import { Pressable, View, useWindowDimensions } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { fontFamilies, theme } from '@/theme';

export type AilGridItem = {
  key: string;
  label: string;
  value: string;
  onPress?: () => void;
  tone?: 'default' | 'warning' | 'danger';
  /** Span in grid slots (default 1). */
  span?: number;
};

type Props = {
  items: AilGridItem[];
  mobileColumns?: number;
  desktopColumns?: number;
  renderItem?: (item: AilGridItem, content: React.ReactNode) => React.ReactNode;
};

/**
 * KPIs laid out like paddy plots seen from above.
 * White tiles separated by 1.5px line dividers inside one 20px-radius block.
 * Caller must provide spans that fill rows completely (no empty plots).
 */
export function AilGrid({ items, mobileColumns = 2, desktopColumns = 3, renderItem }: Props) {
  const { width } = useWindowDimensions();
  const columns = width >= 1024 ? desktopColumns : mobileColumns;

  const toneValue = (tone?: AilGridItem['tone']) => {
    if (tone === 'warning') return theme.colors.warning;
    if (tone === 'danger') return theme.colors.sindur;
    return theme.colors.neel;
  };

  return (
    <View className="overflow-hidden border-line bg-line" style={{ borderRadius: 20, borderWidth: 1.5 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', margin: -0.75 }}>
        {items.map((item) => {
          const span = Math.max(1, Math.min(item.span ?? 1, columns));
          const basis = `${(span / columns) * 100}%` as const;
          const content = (
            <View className="bg-surface px-4 py-4" style={{ minHeight: 96 }}>
              <View className="gap-2">
                <AppText
                  style={{ fontFamily: fontFamilies.hind.medium, fontSize: 13, lineHeight: 20, color: theme.colors.muted }}
                  numberOfLines={2}
                >
                  {item.label}
                </AppText>
                <AppText
                  style={{
                    fontFamily: fontFamilies.anek.bold,
                    fontSize: 32,
                    lineHeight: 44,
                    color: toneValue(item.tone),
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {item.value}
                </AppText>
              </View>
            </View>
          );

          const inner = renderItem ? (
            renderItem(item, content)
          ) : item.onPress ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.label}
              onPress={item.onPress}
              className="active:opacity-85"
              style={{ flex: 1 }}
            >
              {content}
            </Pressable>
          ) : (
            content
          );

          return (
            <View
              key={item.key}
              style={{
                flexBasis: basis,
                maxWidth: basis,
                minWidth: basis,
                padding: 0.75,
                flexGrow: 1,
              }}
            >
              {inner}
            </View>
          );
        })}
      </View>
    </View>
  );
}
