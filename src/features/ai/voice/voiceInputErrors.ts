import type { TranslationKey } from '@/i18n';

import type { VoiceInputErrorCode } from './voiceInput';

/** Localized, non-technical copy for every dictation failure. */
export function voiceInputErrorKey(code: VoiceInputErrorCode): TranslationKey {
  switch (code) {
    case 'unsupported':
      return 'ai.voice.unsupported';
    case 'permission-denied':
      return 'ai.voice.permissionDenied';
    case 'no-speech':
      return 'ai.voice.noSpeech';
    case 'language-not-supported':
      return 'ai.voice.languageNotSupported';
    case 'network':
      return 'ai.voice.network';
    default:
      return 'ai.voice.failed';
  }
}
