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
