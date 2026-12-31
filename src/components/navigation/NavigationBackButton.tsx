import { Ionicons } from '@expo/vector-icons';
import type { Href } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { useBackNavigation } from '@/features/navigation/useBackNavigation';
import { useTranslation, type TranslationKey } from '@/i18n';
import { theme } from '@/theme';
import { useAppShell } from './AppShellContext';

type Props = {
  fallbackHref?: Href | null;
  labelKey?: TranslationKey;
  compact?: boolean;
};

/** History-aware back control: pops real history, otherwise replaces with a parent route. */
export function NavigationBackButton({ fallbackHref, labelKey = 'common.back', compact }: Props) {
  const { t } = useTranslation();
  const shell = useAppShell();
  const { action, goBack } = useBackNavigation({ fallbackHref });

  // AppShell topbar already renders the contextual back button.
  if (shell) return null;

  if (action.kind === 'none') return null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(labelKey)}
      hitSlop={{ top: 8, right: 8, bottom: 8, left: 8 }}
      onPress={goBack}
      className={`min-h-11 flex-row items-center gap-1 rounded-xl ${compact ? 'px-2' : 'border border-line bg-surface px-3'} py-2 active:opacity-80`}
    >
      <Ionicons name="chevron-back" size={18} color={theme.colors.neel} />
      {compact ? null : (
        <View>
          <AppText className="font-semibold text-neel">{t(labelKey)}</AppText>
        </View>
      )}
    </Pressable>
  );
}

/** Text variant used by auth screens that previously hardcoded a login link. */
export function NavigationBackLink({ fallbackHref, labelKey = 'common.back' }: Omit<Props, 'compact'>) {
  const { t } = useTranslation();
  const shell = useAppShell();
  const { action, goBack } = useBackNavigation({ fallbackHref });

  if (shell) return null;

  if (action.kind === 'none') return null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(labelKey)}
      onPress={goBack}
      className="rounded-xl px-3 py-2"
    >
      <AppText className="text-center font-semibold text-[var(--thread,#126B47)]">{t(labelKey)}</AppText>
    </Pressable>
  );
}
