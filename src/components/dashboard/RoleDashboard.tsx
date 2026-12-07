import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { View } from 'react-native';

import { AppText } from '@/components/common/AppText';
import { Button } from '@/components/common/Button';
import { Card } from '@/components/common/Card';
import { Screen } from '@/components/common/Screen';
import type { TranslationKey } from '@/i18n';
import { useTranslation } from '@/i18n';
import { theme } from '@/theme';

export function RoleDashboard({
  titleKey,
  noteKey,
}: {
  titleKey: TranslationKey;
  noteKey?: TranslationKey;
}) {
  const { t } = useTranslation();

  return (
    <Screen scroll>
      <View className="mx-auto w-full max-w-4xl gap-6 px-4 py-8 sm:px-6">
        <View className="gap-2">
          <AppText variant="caption">{t('dashboard.welcome')}</AppText>
          <AppText variant="pageTitle" className="text-secondary">
            {t(titleKey)}
          </AppText>
        </View>

        <Card className="items-center gap-4 p-8">
          <View className="h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft">
            <Ionicons name="construct-outline" size={28} color={theme.colors.primary} />
          </View>
          <View className="gap-1">
            <AppText variant="sectionTitle" className="text-center">
              {t('dashboard.comingSoon')}
            </AppText>
            <AppText variant="caption" className="text-center">
              {t('dashboard.comingSoonDetail')}
            </AppText>
          </View>
        </Card>

        {noteKey ? (
          <Card className="border-primary/15 bg-primary-soft">
            <AppText variant="caption" className="text-primary-dark">
              {t(noteKey)}
            </AppText>
          </Card>
        ) : null}

        <Button label={t('profile.title')} variant="outline" onPress={() => router.push('/profile')} />
      </View>
    </Screen>
  );
}
