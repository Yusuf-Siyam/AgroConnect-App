import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';

import type { SuggestionItem } from '@/constants/agroSuggestions';
import { useTranslation } from '@/i18n';
import { theme } from '@/theme';
import { filterSuggestions, suggestionLabel } from '@/utils/suggestions';

import { AppText } from './AppText';

export type AutoSuggestValueField = 'en' | 'bn' | 'locale';

type AutoSuggestFieldProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  items: SuggestionItem[];
  placeholder?: string;
  error?: string;
  editable?: boolean;
  maxLength?: number;
  className?: string;
  testID?: string;
  /** Which language to insert. Use `en` for districts and stored backend values. */
  valueField?: AutoSuggestValueField;
  /** Number of quick-pick chips when the field is focused and empty. */
  quickLimit?: number;
  onBlur?: () => void;
};

function insertValue(
  item: SuggestionItem,
  valueField: AutoSuggestValueField,
  locale: 'bn' | 'en',
): string {
  if (valueField === 'en') return item.en;
  if (valueField === 'bn') return item.bn;
  return suggestionLabel(item, locale);
}

/**
 * Text input with an optional floating suggestion panel. The typed value is
 * always kept as-is, so a farmer can enter a crop, district or product that is
 * not in the local dictionary.
 */
export function AutoSuggestField({
  label,
  value,
  onChangeText,
  items,
  placeholder,
  error,
  editable = true,
  maxLength,
  className = '',
  testID,
  valueField = 'locale',
  quickLimit = 4,
  onBlur,
}: AutoSuggestFieldProps) {
  const { t, locale } = useTranslation();
  const [focused, setFocused] = useState(false);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (blurTimer.current) clearTimeout(blurTimer.current);
    },
    [],
  );

  const matches = useMemo(
    () => filterSuggestions(items, value, locale, 6),
    [items, value, locale],
  );
  const quickPicks = useMemo(
    () => filterSuggestions(items, '', locale, quickLimit),
    [items, locale, quickLimit],
  );

  const open = editable && focused && matches.length > 0;

  const choose = (item: SuggestionItem) => {
    onChangeText(insertValue(item, valueField, locale));
    setFocused(false);
  };

  return (
    <View className={`gap-2 ${className}`}>
      <AppText variant="label" className="text-ink/90">
        {label}
      </AppText>
      <View className="relative" style={{ zIndex: 30 }}>
        <TextInput
          testID={testID}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={theme.colors.muted}
          editable={editable}
          maxLength={maxLength}
          accessibilityLabel={label}
          accessibilityHint={t('suggestions.hint')}
          onFocus={() => {
            if (blurTimer.current) clearTimeout(blurTimer.current);
            setFocused(true);
          }}
          onBlur={() => {
            onBlur?.();
            blurTimer.current = setTimeout(() => setFocused(false), 150);
          }}
          className={`min-h-12 rounded-xl border bg-surface-muted px-4 py-3 text-base leading-6 text-ink ${
            error ? 'border-danger bg-danger-soft/30' : 'border-line focus:border-primary'
          }`}
          style={{ textAlignVertical: 'center' }}
        />

        {open ? (
          <View
            className="absolute left-0 right-0 mt-1 overflow-hidden rounded-xl border border-line bg-surface"
            style={{ top: '100%', zIndex: 40, elevation: 8 }}
          >
            {value.trim() === '' && quickPicks.length > 0 ? (
              <View className="border-b border-line px-3 py-2">
                <AppText variant="caption">{t('suggestions.quickTitle')}</AppText>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                  <View className="mt-1 flex-row gap-2">
                    {quickPicks.map((item) => (
                      <Pressable
                        key={`quick-${item.id}`}
                        accessibilityRole="button"
                        accessibilityLabel={suggestionLabel(item, locale)}
                        accessibilityHint={t('suggestions.use')}
                        onPress={() => choose(item)}
                        className="min-h-11 justify-center rounded-full border border-primary/30 bg-primary-soft px-3"
                      >
                        <AppText variant="caption" className="text-primary-dark">
                          {suggestionLabel(item, locale)}
                        </AppText>
                      </Pressable>
                    ))}
                  </View>
                </ScrollView>
              </View>
            ) : null}

            <ScrollView style={{ maxHeight: 240 }} keyboardShouldPersistTaps="handled">
              {matches.map((item) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={suggestionLabel(item, locale)}
                  accessibilityHint={t('suggestions.use')}
                  onPress={() => choose(item)}
                  className="min-h-12 flex-row items-center justify-between gap-2 border-b border-line px-4 last:border-b-0"
                >
                  <AppText>{suggestionLabel(item, locale)}</AppText>
                  {locale === 'bn' ? (
                    <AppText variant="caption">{item.en}</AppText>
                  ) : (
                    <AppText variant="caption">{item.bn}</AppText>
                  )}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}
      </View>
      {error ? <AppText variant="error">{error}</AppText> : null}
    </View>
  );
}
