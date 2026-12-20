import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { voiceInputErrorKey } from '@/features/ai/voice/voiceInputErrors';
import { useVoiceInput } from '@/features/ai/voice/useVoiceInput';
import { useTranslation } from '@/i18n';
import { theme } from '@/theme';

import { AppText } from './AppText';

type VoiceMicButtonProps = {
  locale: 'bn' | 'en';
  /** Fills the editable field; never sends. */
  onResult: (text: string) => void;
  disabled?: boolean;
  className?: string;
  testID?: string;
};

/** Compact mic control with localized permission and availability errors. */
export function VoiceMicButton({
  locale,
  onResult,
  disabled = false,
  className = '',
  testID,
}: VoiceMicButtonProps) {
  const { t } = useTranslation();
  const { listening, error, start } = useVoiceInput({ locale, onResult });

  return (
    <View className={`gap-1 ${className}`}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={listening ? t('ai.voice.stop') : t('ai.voice.mic')}
        accessibilityHint={t('ai.voice.micHint')}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={start}
        className={`min-h-12 min-w-12 items-center justify-center rounded-xl border px-3 ${
          listening ? 'border-primary bg-primary-soft' : 'border-line bg-surface'
        } ${disabled ? 'opacity-40' : ''}`}
      >
        {listening ? (
          <ActivityIndicator color={theme.colors.primary} />
        ) : (
          <Ionicons name="mic-outline" size={22} color={theme.colors.primaryDark} />
        )}
      </Pressable>
      {listening ? (
        <AppText variant="caption" className="text-center text-primary-dark">
          {t('ai.voice.listening')}
        </AppText>
      ) : null}
      {error ? <AppText variant="error">{t(voiceInputErrorKey(error))}</AppText> : null}
    </View>
  );
}
