import { Pressable, View } from 'react-native';

import { useTranslation } from '@/i18n';
import type { TranslationKey } from '@/i18n';
import type { Locale } from '@/types/locale';

import { AppText } from './AppText';

const options: { value: Locale; labelKey: TranslationKey }[] = [
  { value: 'bn', labelKey: 'language.bangla' },
  { value: 'en', labelKey: 'language.english' },
];

type Props = {
  compact?: boolean;
};

export function LanguageSwitcher({ compact = false }: Props) {
  const { locale, setLocale, t } = useTranslation();

  return (
    <View
      className={`flex-row gap-1 rounded-full border border-line bg-surface-muted p-1 ${
        compact ? 'self-start' : 'self-start'
      }`}
      accessibilityRole="radiogroup"
      accessibilityLabel={t('common.language')}
    >
      {options.map((option) => {
        const selected = locale === option.value;
        const label = t(option.labelKey);
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={() => setLocale(option.value)}
            className={`min-h-10 items-center justify-center rounded-full px-3 py-2 ${
              selected ? 'bg-surface shadow-sm border border-primary/20' : ''
            } ${compact ? 'min-w-[56px]' : 'min-w-[84px]'}`}
          >
            <AppText
              variant="caption"
              className={selected ? 'font-semibold text-primary-dark' : 'font-medium text-muted'}
            >
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
