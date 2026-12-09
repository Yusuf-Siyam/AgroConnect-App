import { useVoiceOutput } from '@/features/ai/voice/voiceOutput';
import { useTranslation } from '@/i18n';

import { Button } from './Button';

type SpeakButtonProps = {
  text: string;
  className?: string;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
};

/**
 * Listen/Stop control for any AI card. Each press replaces any other speech.
 */
export function SpeakButton({ text, className = '', variant = 'outline' }: SpeakButtonProps) {
  const { t, locale } = useTranslation();
  const { speaking, supported, speak, stop } = useVoiceOutput();

  return (
    <Button
      label={speaking ? t('ai.voice.stop') : t('ai.voice.listen')}
      variant={variant}
      className={className}
      disabled={!supported || !text.trim()}
      onPress={() => (speaking ? stop() : speak(text, locale))}
    />
  );
}
