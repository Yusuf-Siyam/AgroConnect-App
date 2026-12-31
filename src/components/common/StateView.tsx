import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, View } from 'react-native';

import { useTranslation } from '@/i18n';
import { fontFamilies, theme } from '@/theme';

import { AppText } from './AppText';
import { Card } from './Card';
import { Button } from './Button';
import { Stitch } from './Stitch';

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
        <View className="h-12 w-12 items-center justify-center rounded-full" style={{ backgroundColor: '#E3F1E9' }}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
        <AppText variant="caption" className="text-center">
          {title ?? t('common.loading')}
        </AppText>
        <View className="mt-2 gap-2 w-full max-w-xs">
          <View className="h-3 rounded-full bg-line/60" />
          <View className="h-3 rounded-full bg-line/40 w-4/5 self-center" />
          <View className="h-3 rounded-full bg-line/30 w-3/5 self-center" />
        </View>
      </View>
    );
  }

  const isError = state === 'error';
  return (
    <Card className="items-center gap-4 px-6 py-10">
      {/* Small stitched frame for empty/error */}
      <View className="items-center gap-2">
        <Stitch count={9} color={isError ? theme.colors.sindur : undefined} />
        <View className="flex-row items-center gap-2">
          <Stitch orientation="vertical" count={4} color={isError ? theme.colors.sindur : undefined} />
          <View
            className={`h-14 w-14 items-center justify-center rounded-full ${
              isError ? 'bg-sindur-tint' : 'bg-[var(--thread-tint,#E3F1E9)]'
            }`}
          >
            <Ionicons
              name={isError ? 'alert-circle-outline' : 'leaf-outline'}
              size={28}
              color={isError ? theme.colors.sindur : theme.colors.primary}
            />
          </View>
          <Stitch orientation="vertical" count={4} color={isError ? theme.colors.sindur : undefined} />
        </View>
        <Stitch count={9} color={isError ? theme.colors.sindur : undefined} />
      </View>
      <View className="gap-1">
        <AppText
          variant="cardTitle"
          className="text-center"
          style={{ fontFamily: fontFamilies.anek.semibold, fontSize: 18, lineHeight: 28, color: theme.colors.neel }}
        >
          {title ?? t(isError ? 'state.errorTitle' : 'state.emptyTitle')}
        </AppText>
        <AppText variant="caption" className="max-w-sm text-center">
          {message ?? t(isError ? 'state.errorMessage' : 'state.emptyMessage')}
        </AppText>
      </View>
      {isError && onRetry ? (
        <View className="mt-1 w-full max-w-56">
          <Button label={t('common.retry')} variant="outline" onPress={onRetry} />
        </View>
      ) : null}
    </Card>
  );
}
