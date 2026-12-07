import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { theme } from '@/theme';

import { AppText } from './AppText';
import { Card } from './Card';
import { Button } from './Button';

type StateViewProps = {
  state: 'loading' | 'error' | 'empty';
  title?: string;
  message?: string;
  onRetry?: () => void;
};

export function StateView({ state, title, message, onRetry }: StateViewProps) {
  const { t } = useTranslation();

  if (state === 'loading') {
    return (
      <View className="items-center justify-center gap-3 py-12">
        <View className="h-12 w-12 items-center justify-center rounded-full bg-primary-soft">
          <ActivityIndicator color={theme.colors.primary} />
        </View>
        <AppText variant="caption" className="text-center">
          {title ?? t('common.loading')}
        </AppText>
      </View>
    );
  }

  const isError = state === 'error';
  return (
    <Card className="items-center gap-3 px-6 py-10">
      <View
        className={`h-14 w-14 items-center justify-center rounded-full ${
          isError ? 'bg-danger-soft' : 'bg-primary-soft'
        }`}
      >
        <Ionicons
          name={isError ? 'alert-circle-outline' : 'leaf-outline'}
          size={28}
          color={isError ? theme.colors.danger : theme.colors.primary}
        />
      </View>
      <View className="gap-1">
        <AppText variant="cardTitle" className="text-center">
          {title ?? t(isError ? 'state.errorTitle' : 'state.emptyTitle')}
        </AppText>
        <AppText variant="caption" className="max-w-sm text-center">
          {message ?? t(isError ? 'state.errorMessage' : 'state.emptyMessage')}
        </AppText>
      </View>
      {isError && onRetry ? (
        <View className="mt-2 w-full max-w-56">
          <Button label={t('common.retry')} variant="outline" onPress={onRetry} />
        </View>
      ) : null}
    </Card>
  );
}
