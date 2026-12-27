import type { Locale } from '@/types/locale';

export type VoicePlatform = 'web' | 'ios' | 'android' | 'unknown';
export type VoiceInputSupport = 'web' | 'native' | 'none';

/** Pure so unsupported environments can be unit tested without native modules. */
export function resolveVoiceInputSupport(input: {
  platform: VoicePlatform;
  hasWebSpeech: boolean;
  nativeModuleAvailable: boolean;
}): VoiceInputSupport {
  if (input.platform === 'web' && input.hasWebSpeech) return 'web';
  if ((input.platform === 'ios' || input.platform === 'android') && input.nativeModuleAvailable) {
    return 'native';
  }
  return 'none';
}

/** Pure TTS availability check, kept separate from platform imports. */
export function resolveVoiceOutputSupport(input: {
  hasWebSpeech: boolean;
  hasNativeSpeech: boolean;
}): boolean {
  return input.hasWebSpeech || input.hasNativeSpeech;
}

function normalizeLanguageTag(value: unknown): string {
  return typeof value === 'string'
    ? value.trim().toLocaleLowerCase().replace(/_/g, '-')
    : '';
}

type VoiceLanguageFields = {
  /** Native voices use `language`; Chrome Web Speech uses `lang`. */
  language?: unknown;
  lang?: unknown;
};

/**
 * Pick a voice for the active locale without ever substituting another
 * language. Bangla prefers bn-BD, then bn-IN, then any other Bengali voice.
 */
export function resolveSpeechVoice<T extends VoiceLanguageFields>(
  voices: T[] | undefined | null,
  locale: Locale,
): T | null {
  if (!Array.isArray(voices)) return null;
  const normalized = voices.map((voice) => ({
    voice,
    language: normalizeLanguageTag(voice?.lang ?? voice?.language),
  }));
  const preferred = locale === 'bn' ? ['bn-bd', 'bn-in'] : ['en-us'];
  for (const tag of preferred) {
    const match = normalized.find((entry) => entry.language === tag);
    if (match) return match.voice;
  }
  const base = locale === 'bn' ? 'bn' : 'en';
  return (
    normalized.find(
      (entry) => entry.language === base || entry.language.startsWith(`${base}-`),
    )?.voice ?? null
  );
}
