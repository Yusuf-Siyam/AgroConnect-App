import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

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
  /** Target script for inserted values. An explicit script also sets row labels. */
  valueField?: AutoSuggestValueField;
  /** Number of quick-pick chips when the field is focused and empty. */
  quickLimit?: number;
  onBlur?: () => void;
};

function insertValue(
  item: SuggestionItem,
  valueField: AutoSuggestValueField,
  displayLocale: 'bn' | 'en',
): string {
  if (valueField === 'en') return item.en;
  if (valueField === 'bn') return item.bn;
  return suggestionLabel(item, displayLocale);
}

/**
 * Text input with an in-flow suggestion panel. The panel expands below the
 * field, so it cannot overlap or clip following controls on web or mobile.
 * Typed values are always kept as-is, including values outside the dictionary.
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
  const [expanded, setExpanded] = useState(false);

  // Explicit target-script fields (for example nameEn/district) show one
  // script only; ordinary fields follow the active app language.
  const displayLocale: 'bn' | 'en' =
    valueField === 'locale' ? locale : valueField;

  const matches = useMemo(
    () => filterSuggestions(items, value, displayLocale, 6),
    [items, value, displayLocale],
  );
  const quickPicks = useMemo(
    () => filterSuggestions(items, '', displayLocale, quickLimit),
    [items, displayLocale, quickLimit],
  );

  const queryEmpty = value.trim() === '';
  const hasSuggestions = queryEmpty ? quickPicks.length > 0 : matches.length > 0;
  const open = editable && expanded && hasSuggestions;

  const choose = (item: SuggestionItem) => {
    onChangeText(insertValue(item, valueField, displayLocale));
    setExpanded(false);
  };

  return (
    <View className={`gap-2 ${className}`}>
      <AppText variant="label" className="text-ink/90">
        {label}
      </AppText>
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
        onBlur={onBlur}
        className={`min-h-12 rounded-xl border bg-surface-muted px-4 py-3 text-base leading-6 text-ink ${
          error ? 'border-danger bg-danger-soft/30' : 'border-line focus:border-primary'
        }`}
        style={{ textAlignVertical: 'center' }}
      />

      {editable && hasSuggestions ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={open ? t('suggestions.hide') : t('suggestions.show')}
          onPress={() => setExpanded((current) => !current)}
          className="min-h-10 flex-row items-center justify-between rounded-lg border border-line bg-surface px-3"
        >
          <AppText variant="caption" className="text-primary-dark">
            {open ? t('suggestions.hide') : t('suggestions.show')}
          </AppText>
          <Ionicons
            name={open ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={theme.colors.primaryDark}
          />
        </Pressable>
      ) : null}

      {open ? (
        <View className="gap-2 rounded-xl border border-line bg-surface p-3">
          {queryEmpty && quickPicks.length > 0 ? (
            <View className="gap-2">
              <AppText variant="caption">{t('suggestions.quickTitle')}</AppText>
              <View className="flex-row flex-wrap gap-2">
                {quickPicks.map((item) => (
                  <Pressable
                    key={`quick-${item.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={suggestionLabel(item, displayLocale)}
                    accessibilityHint={t('suggestions.use')}
                    onPress={() => choose(item)}
                    className="min-h-11 justify-center rounded-full border border-primary/30 bg-primary-soft px-3"
                  >
                    <AppText variant="caption" className="text-primary-dark">
                      {suggestionLabel(item, displayLocale)}
                    </AppText>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {!queryEmpty ? (
            <View className="gap-1">
              {matches.map((item) => (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityLabel={suggestionLabel(item, displayLocale)}
                  accessibilityHint={t('suggestions.use')}
                  onPress={() => choose(item)}
                  className="min-h-12 justify-center rounded-lg border-b border-line px-1 last:border-b-0"
                >
                  <AppText>{suggestionLabel(item, displayLocale)}</AppText>
                </Pressable>
              ))}
            </View>
          ) : null}
        </View>
      ) : null}

      {error ? <AppText variant="error">{error}</AppText> : null}
    </View>
  );
}
