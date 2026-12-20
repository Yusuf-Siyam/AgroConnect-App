import type { TranslationKey } from '@/i18n';

export type VoiceOutputErrorCode = 'banglaVoiceUnavailable' | 'notAllowed' | 'failed';

/** Localized, non-technical copy for failed read-aloud attempts. */
export function voiceOutputErrorKey(code: VoiceOutputErrorCode): TranslationKey {
  switch (code) {
    case 'banglaVoiceUnavailable':
      return 'ai.voice.banglaVoiceUnavailable';
    case 'notAllowed':
      return 'ai.voice.notAllowedTapListen';
    default:
      return 'ai.voice.speakFailed';
  }
}

/** Chrome emits these engine errors; map them to actionable local copy. */
export function speechErrorToCode(error?: string): VoiceOutputErrorCode | null {
  switch (error) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'notAllowed';
    case 'canceled':
    case 'interrupted':
      return null;
    default:
      return 'failed';
  }
}
