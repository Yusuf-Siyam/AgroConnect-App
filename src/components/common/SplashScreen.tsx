import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { theme } from '@/theme';

import { AppText } from './AppText';

export function SplashScreen() {
  const { t } = useTranslation();

  return (
    <View className="flex-1 items-center justify-center gap-5 bg-canvas px-6">
      <View className="h-20 w-20 items-center justify-center rounded-3xl bg-primary-soft">
        <Ionicons name="leaf" size={40} color={theme.colors.primary} />
      </View>
      <View className="items-center gap-2">
        <AppText variant="pageTitle" className="text-center text-secondary">
          {t('common.appName')}
        </AppText>
        <AppText variant="subtitle" className="text-center">
          {t('common.tagline')}
        </AppText>
      </View>
      <ActivityIndicator color={theme.colors.primary} />
      <AppText variant="caption">{t('common.loading')}</AppText>
    </View>
  );
}
