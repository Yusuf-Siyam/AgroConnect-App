import { View } from 'react-native';

import { voiceOutputErrorKey } from '@/features/ai/voice/voiceOutputErrors';
import { useVoiceOutput } from '@/features/ai/voice/voiceOutput';
import { useTranslation } from '@/i18n';

import { AppText } from './AppText';
import { Button } from './Button';

type SpeakButtonProps = {
  text: string;
  className?: string;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
};

/**
 * Listen/Stop control for any AI card. Each press replaces any other speech.
 * A missing Bengali voice is reported instead of silently reading in English.
 */
export function SpeakButton({ text, className = '', variant = 'outline' }: SpeakButtonProps) {
  const { t, locale } = useTranslation();
  const { speaking, supported, error, speak, stop } = useVoiceOutput();
  const canSpeak = typeof text === 'string' && text.trim().length > 0;

  return (
    <View className="gap-1">
      <Button
        label={speaking ? t('ai.voice.stop') : t('ai.voice.listen')}
        variant={variant}
        className={className}
        disabled={!supported || !canSpeak}
        onPress={() => (speaking ? stop() : speak(text, locale))}
      />
      {error ? (
        <AppText variant="caption" className="text-amber-700">
          {t(voiceOutputErrorKey(error))}
        </AppText>
      ) : null}
    </View>
  );
}
