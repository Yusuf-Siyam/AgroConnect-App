import { Platform } from 'react-native';

import type { Locale } from '@/types/locale';

import { resolveVoiceInputSupport, type VoiceInputSupport, type VoicePlatform } from './voiceSupport';

declare const require: (id: string) => unknown;

export type VoiceInputErrorCode =
  | 'unsupported'
  | 'permission-denied'
  | 'no-speech'
  | 'language-not-supported'
  | 'network'
  | 'failed';

export type VoiceInputOptions = {
  locale: Locale;
  /** Final transcript only; the caller keeps it editable and never auto-sends. */
  onResult: (text: string) => void;
  onError: (code: VoiceInputErrorCode) => void;
  onEnd?: () => void;
};

export type VoiceInputHandle = {
  stop(): void;
  abort(): void;
};

type WebRecognitionEvent = {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
};

type WebRecognition = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: WebRecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

type WebRecognitionCtor = new () => WebRecognition;

type WebSpeechGlobal = typeof globalThis & {
  SpeechRecognition?: WebRecognitionCtor;
  webkitSpeechRecognition?: WebRecognitionCtor;
};

function platform(): VoicePlatform {
  if (Platform.OS === 'web' || Platform.OS === 'ios' || Platform.OS === 'android') return Platform.OS;
  return 'unknown';
}

function webRecognitionCtor(): WebRecognitionCtor | null {
  if (typeof globalThis === 'undefined') return null;
  const candidate = globalThis as WebSpeechGlobal;
  return candidate.SpeechRecognition ?? candidate.webkitSpeechRecognition ?? null;
}

type NativeSpeechModule = typeof import('expo-speech-recognition');

function nativeModule(): NativeSpeechModule | null {
  const current = platform();
  if (current !== 'ios' && current !== 'android') return null;
  try {
    // Lazy require: Expo Go has no native recognizer, so this throws and we
    // gracefully fall back to typing instead of crashing the app.
    const loaded = require('expo-speech-recognition') as NativeSpeechModule;
    return typeof loaded?.ExpoSpeechRecognitionModule?.start === 'function' ? loaded : null;
  } catch {
    return null;
  }
}

export function getVoiceInputSupport(): VoiceInputSupport {
  return resolveVoiceInputSupport({
    platform: platform(),
    hasWebSpeech: webRecognitionCtor() !== null,
    nativeModuleAvailable: nativeModule() !== null,
  });
}

export function isVoiceInputSupported(): boolean {
  return getVoiceInputSupport() !== 'none';
}

export function voiceLanguageTag(locale: Locale): string {
  return locale === 'bn' ? 'bn-BD' : 'en-US';
}

function mapWebError(code: string): VoiceInputErrorCode {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'permission-denied';
    case 'no-speech':
      return 'no-speech';
    case 'language-not-supported':
      return 'language-not-supported';
    case 'network':
      return 'network';
    default:
      return 'failed';
  }
}

function mapNativeError(code: string): VoiceInputErrorCode {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'permission-denied';
    case 'no-speech':
    case 'speech-timeout':
      return 'no-speech';
    case 'language-not-supported':
      return 'language-not-supported';
    case 'network':
      return 'network';
    default:
      return 'failed';
  }
}

function startWeb(options: VoiceInputOptions): VoiceInputHandle | null {
  const Ctor = webRecognitionCtor();
  if (!Ctor) {
    options.onError('unsupported');
    return null;
  }

  let aborted = false;
  const recognition = new Ctor();
  recognition.lang = voiceLanguageTag(options.locale);
  recognition.interimResults = false;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const transcript = Array.from(event.results)
      .map((result) => result[0]?.transcript ?? '')
      .join(' ')
      .trim();
    if (transcript) options.onResult(transcript);
  };
  recognition.onerror = (event) => {
    if (aborted || event.error === 'aborted') return;
    options.onError(mapWebError(event.error));
  };
  recognition.onend = () => {
    if (!aborted) options.onEnd?.();
  };

  try {
    recognition.start();
  } catch {
    options.onError('failed');
    return null;
  }

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // Ignore stop failures after the browser already ended the session.
      }
    },
    abort: () => {
      aborted = true;
      try {
        recognition.abort();
      } catch {
        // Ignore abort failures.
      }
    },
  };
}

function startNative(options: VoiceInputOptions): VoiceInputHandle | null {
  const loaded = nativeModule();
  if (!loaded) {
    options.onError('unsupported');
    return null;
  }

  let aborted = false;
  let finished = false;
  let subscriptions: { remove(): void }[] = [];

  const cleanup = () => {
    for (const subscription of subscriptions) {
      try {
        subscription.remove();
      } catch {
        // Native subscriptions may already be gone.
      }
    }
    subscriptions = [];
  };

  const finish = (code?: VoiceInputErrorCode) => {
    if (finished) return;
    finished = true;
    cleanup();
    if (code) {
      if (!aborted) options.onError(code);
      return;
    }
    if (!aborted) options.onEnd?.();
  };

  const module = loaded.ExpoSpeechRecognitionModule;
  void (async () => {
    try {
      const permission = await module.requestPermissionsAsync();
      if (aborted) return;
      if (!permission.granted) {
        finish('permission-denied');
        return;
      }

      subscriptions = [
        module.addListener('result', (event) => {
          if (aborted || !event.isFinal) return;
          const transcript = event.results?.[0]?.transcript?.trim();
          if (transcript) options.onResult(transcript);
        }),
        module.addListener('error', (event) => {
          if (aborted || event.error === 'aborted') return;
          finish(mapNativeError(event.error));
        }),
        module.addListener('end', () => finish()),
      ];

      module.start({
        lang: voiceLanguageTag(options.locale),
        interimResults: false,
        continuous: false,
        maxAlternatives: 1,
        addsPunctuation: true,
      });
    } catch {
      finish('failed');
    }
  })();

  return {
    stop: () => {
      try {
        module.stop();
      } catch {
        // Ignore stop failures.
      }
    },
    abort: () => {
      aborted = true;
      try {
        module.abort();
      } catch {
        // Ignore abort failures.
      }
      cleanup();
    },
  };
}

/**
 * Start one-shot dictation. Returns a handle to stop/abort, or null when voice
 * input is not available. Never throws.
 */
export function startVoiceInput(options: VoiceInputOptions): VoiceInputHandle | null {
  const support = getVoiceInputSupport();
  if (support === 'web') return startWeb(options);
  if (support === 'native') return startNative(options);
  options.onError('unsupported');
  return null;
}
