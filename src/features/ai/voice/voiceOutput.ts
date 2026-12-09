import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import type { Locale } from '@/types/locale';

declare const require: (id: string) => unknown;

let globalSpeaking = false;
const speakingListeners = new Set<() => void>();

function setGlobalSpeaking(value: boolean) {
  if (globalSpeaking === value) return;
  globalSpeaking = value;
  for (const listener of speakingListeners) listener();
}

function subscribeSpeaking(listener: () => void) {
  speakingListeners.add(listener);
  return () => {
    speakingListeners.delete(listener);
  };
}

type SpeechSynthesisLike = {
  speaking: boolean;
  speak(utterance: unknown): void;
  cancel(): void;
};

type UtteranceLike = {
  text: string;
  lang: string;
  rate: number;
  pitch: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};

type UtteranceCtor = new (text: string) => UtteranceLike;

type WebSpeechGlobal = typeof globalThis & {
  speechSynthesis?: SpeechSynthesisLike;
  SpeechSynthesisUtterance?: UtteranceCtor;
};

function webSpeech(): WebSpeechGlobal | null {
  if (typeof globalThis === 'undefined') return null;
  const candidate = globalThis as WebSpeechGlobal;
  if (candidate.speechSynthesis && candidate.SpeechSynthesisUtterance) return candidate;
  return null;
}

function nativeSpeech(): typeof import('expo-speech') | null {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return null;
  try {
    // Lazy so web, tests and Expo Go without the module never crash at import.
    return require('expo-speech') as typeof import('expo-speech');
  } catch {
    return null;
  }
}

export function speechLanguageTag(locale: Locale): string {
  return locale === 'bn' ? 'bn-BD' : 'en-US';
}

/** True when this runtime can read text out loud. */
export function isVoiceOutputSupported(): boolean {
  return webSpeech() !== null || nativeSpeech() !== null;
}

export type SpeakOptions = {
  locale: Locale;
  onStart?: () => void;
  onDone?: () => void;
  onError?: () => void;
};

/** Stop any queued or active utterance. Safe to call anywhere. */
export function stopSpeaking(): void {
  setGlobalSpeaking(false);
  const web = webSpeech();
  if (web?.speechSynthesis) {
    try {
      web.speechSynthesis.cancel();
    } catch {
      // A cancelled or unavailable engine must never crash the screen.
    }
  }
  const native = nativeSpeech();
  if (native) {
    void native.stop().catch(() => undefined);
  }
}

/**
 * Speak text with the platform engine. Any previous utterance is stopped first,
 * so tapping Listen on another card never overlaps audio.
 */
export function speakText(text: string, options: SpeakOptions): void {
  const clean = text.trim();
  if (!clean) return;
  stopSpeaking();
  setGlobalSpeaking(true);

  const finish = (callback?: () => void) => {
    setGlobalSpeaking(false);
    callback?.();
  };

  const lang = speechLanguageTag(options.locale);
  const web = webSpeech();
  if (web?.speechSynthesis && web.SpeechSynthesisUtterance) {
    try {
      const utterance = new web.SpeechSynthesisUtterance(clean);
      utterance.lang = lang;
      utterance.rate = 0.98;
      utterance.pitch = 1;
      utterance.onstart = () => options.onStart?.();
      utterance.onend = () => finish(options.onDone);
      utterance.onerror = () => finish(options.onError);
      web.speechSynthesis.speak(utterance);
    } catch {
      finish(options.onError);
    }
    return;
  }

  const native = nativeSpeech();
  if (!native) {
    finish(options.onError);
    return;
  }
  try {
    native.speak(clean, {
      language: lang,
      rate: 0.98,
      onStart: () => options.onStart?.(),
      onDone: () => finish(options.onDone),
      onStopped: () => finish(options.onDone),
      onError: () => finish(options.onError),
    });
  } catch {
    finish(options.onError);
  }
}

function getSpeakingSnapshot(): boolean {
  return globalSpeaking;
}

/**
 * Shared Listen/Stop controller. Every card reads the same speaking state, so
 * starting one utterance flips the others back to "Listen".
 */
export function useVoiceOutput() {
  const speaking = useSyncExternalStore(subscribeSpeaking, getSpeakingSnapshot, getSpeakingSnapshot);

  useEffect(() => stopSpeaking, []);

  const speak = useCallback((text: string, locale: Locale) => {
    speakText(text, { locale });
  }, []);

  const stop = useCallback(() => {
    stopSpeaking();
  }, []);

  return { speaking, supported: isVoiceOutputSupported(), speak, stop };
}
