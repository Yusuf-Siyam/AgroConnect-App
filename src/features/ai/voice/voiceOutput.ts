import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import type { Locale } from '@/types/locale';

import { splitSpeechChunks } from './speechChunks';
import { resolveSpeechVoice } from './voiceSupport';
import {
  speechErrorToCode,
  type VoiceOutputErrorCode,
} from './voiceOutputErrors';

export type { VoiceOutputErrorCode } from './voiceOutputErrors';

declare const require: (id: string) => unknown;

const VOICE_LOAD_TIMEOUT_MS = 1500;

let globalSpeaking = false;
let speechGeneration = 0;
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

type SpeechVoiceLike = {
  /** Chrome Web Speech exposes `lang`; native voices expose `language`. */
  language?: string;
  lang?: string;
  voiceURI?: string;
  name?: string;
  default?: boolean;
};

type SpeechErrorEventLike = { error?: string };

type NativeVoiceLike = {
  identifier: string;
  language: string;
};

type SpeechSynthesisLike = {
  speaking: boolean;
  pending: boolean;
  paused: boolean;
  speak(utterance: unknown): void;
  cancel(): void;
  resume?(): void;
  getVoices?(): SpeechVoiceLike[];
  addEventListener?(type: 'voiceschanged', listener: () => void): void;
  removeEventListener?(type: 'voiceschanged', listener: () => void): void;
  onvoiceschanged?: (() => void) | null;
};

type UtteranceLike = {
  text: string;
  lang: string;
  rate: number;
  pitch: number;
  voice?: SpeechVoiceLike | null;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event?: SpeechErrorEventLike) => void) | null;
};

type UtteranceCtor = new (text: string) => UtteranceLike;

type WebSpeechGlobal = {
  speechSynthesis?: SpeechSynthesisLike;
  SpeechSynthesisUtterance?: UtteranceCtor;
};

type NativeSpeechModule = {
  speak(
    text: string,
    options: {
      language?: string;
      voice?: string;
      rate?: number;
      pitch?: number;
      onStart?: () => void;
      onDone?: () => void;
      onStopped?: () => void;
      onError?: () => void;
    },
  ): void;
  stop(): Promise<void>;
  getAvailableVoicesAsync?(): Promise<NativeVoiceLike[]>;
};

function webSpeech(): WebSpeechGlobal | null {
  if (typeof globalThis === 'undefined') return null;
  const candidate = globalThis as unknown as WebSpeechGlobal;
  if (candidate.speechSynthesis && candidate.SpeechSynthesisUtterance) return candidate;
  return null;
}

function nativeSpeech(): NativeSpeechModule | null {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return null;
  try {
    // Lazy so web, tests and Expo Go without the module never crash at import.
    const loaded = require('expo-speech') as NativeSpeechModule | null;
    return typeof loaded?.speak === 'function' ? loaded : null;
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
  onError?: (code: VoiceOutputErrorCode) => void;
};

/** Cancel only a real active/pending utterance, as Chrome dislikes blind cancels. */
function cancelWebSpeech(): boolean {
  const web = webSpeech();
  const synthesis = web?.speechSynthesis;
  if (!synthesis || (!synthesis.speaking && !synthesis.pending)) return false;
  try {
    synthesis.cancel();
    return true;
  } catch {
    return false;
  }
}

/** Stop any queued or active utterance. Returns true when Chrome was cancelled. */
export function stopSpeaking(): boolean {
  speechGeneration += 1;
  setGlobalSpeaking(false);
  const canceledWeb = cancelWebSpeech();
  const native = nativeSpeech();
  if (native) {
    void native.stop().catch(() => undefined);
  }
  return canceledWeb;
}

function readWebVoices(synthesis: SpeechSynthesisLike): SpeechVoiceLike[] {
  try {
    return synthesis.getVoices?.() ?? [];
  } catch {
    return [];
  }
}

function findWebVoice(
  synthesis: SpeechSynthesisLike,
  locale: Locale,
): SpeechVoiceLike | null {
  return resolveSpeechVoice(readWebVoices(synthesis), locale);
}

/**
 * Chrome sometimes populates voices only after `voiceschanged`. We wait only
 * when the list is empty; Bangla still refuses to return an English substitute.
 */
function waitForWebVoice(
  synthesis: SpeechSynthesisLike,
  locale: Locale,
): Promise<SpeechVoiceLike | null> {
  const immediate = findWebVoice(synthesis, locale);
  if (immediate || locale !== 'bn') return Promise.resolve(immediate);

  return new Promise((resolveVoice) => {
    let settled = false;
    const add = synthesis.addEventListener;
    const remove = synthesis.removeEventListener;

    const cleanup = () => {
      clearTimeout(timer);
      if (add && remove) remove.call(synthesis, 'voiceschanged', check);
      else synthesis.onvoiceschanged = null;
    };
    const finish = (voice: SpeechVoiceLike | null) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolveVoice(voice);
    };
    const check = () => {
      const found = findWebVoice(synthesis, locale);
      if (found) finish(found);
    };

    if (add && remove) add.call(synthesis, 'voiceschanged', check);
    else synthesis.onvoiceschanged = check;
    const timer = setTimeout(() => finish(findWebVoice(synthesis, locale)), VOICE_LOAD_TIMEOUT_MS);
    check();
  });
}

async function resolveNativeVoice(
  module: NativeSpeechModule,
  locale: Locale,
): Promise<NativeVoiceLike | null> {
  if (typeof module.getAvailableVoicesAsync !== 'function') return null;
  try {
    return resolveSpeechVoice(await module.getAvailableVoicesAsync(), locale);
  } catch {
    return null;
  }
}

function warnWebError(
  error: string | undefined,
  voice: SpeechVoiceLike | null,
  chunkLength: number,
  err?: unknown,
) {
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.warn('[TTS]', {
      error,
      voiceName: voice?.name ?? null,
      voiceLang: voice?.language ?? voice?.lang ?? null,
      chunkLength,
      stack: err instanceof Error ? err.stack : undefined,
    });
  }
}

/**
 * Speak text with a voice that matches the active locale. Web replies are
 * queued in short, sentence-aligned chunks; Bangla never falls back to English,
 * and a manual Listen press during auto-read stops the old speech instead of
 * starting an overlapping second one.
 */
export async function speakText(text: string, options: SpeakOptions): Promise<void> {
  const chunks = splitSpeechChunks(text);
  if (chunks.length === 0) return;

  const canceledWeb = stopSpeaking();
  const generation = speechGeneration;
  setGlobalSpeaking(true);

  let finished = false;
  let chunkIndex = 0;
  let startNotified = false;
  const valid = () => !finished && generation === speechGeneration;
  const finish = (callback?: () => void, code?: VoiceOutputErrorCode) => {
    if (!valid()) return;
    finished = true;
    setGlobalSpeaking(false);
    if (code) options.onError?.(code);
    else callback?.();
  };

  const speakQueue = (
    synthesis: SpeechSynthesisLike,
    utteranceCtor: UtteranceCtor,
    voice: SpeechVoiceLike | null,
    lang: string,
  ) => {
    const speakNext = () => {
      if (!valid()) return;
      if (chunkIndex >= chunks.length) {
        finish(options.onDone);
        return;
      }

      const chunk = chunks[chunkIndex++] ?? '';
      if (synthesis.paused && typeof synthesis.resume === 'function') synthesis.resume();

      const utterance = new utteranceCtor(chunk);
      utterance.lang = lang;
      if (voice) utterance.voice = voice;
      utterance.rate = 0.98;
      utterance.pitch = 1;
      utterance.onstart = () => {
        if (!valid() || startNotified) return;
        startNotified = true;
        options.onStart?.();
      };
      utterance.onend = () => {
        if (valid()) speakNext();
      };
      utterance.onerror = (event) => {
        if (!valid()) return;
        const error = event?.error;
        warnWebError(error, voice, chunk.length);
        const code = speechErrorToCode(error);
        if (code === null) finish(options.onDone);
        else finish(undefined, code);
      };

      try {
        synthesis.speak(utterance);
      } catch (error) {
        warnWebError(error instanceof Error ? error.message : 'speak', voice, chunk.length, error);
        finish(undefined, 'failed');
      }
    };
    return speakNext;
  };

  try {
    const lang = speechLanguageTag(options.locale);
    const web = webSpeech();
    if (web?.speechSynthesis && web.SpeechSynthesisUtterance) {
      const synthesis = web.speechSynthesis;
      const voices = readWebVoices(synthesis);

      // Non-empty list: decide and speak in this same task so a user tap keeps
      // its browser gesture. Only an empty list is worth waiting for.
      if (voices.length > 0 || options.locale === 'en') {
        const voice = resolveSpeechVoice(voices, options.locale);
        if (options.locale === 'bn' && !voice) {
          finish(undefined, 'banglaVoiceUnavailable');
          return;
        }
        const start = speakQueue(synthesis, web.SpeechSynthesisUtterance, voice, lang);
        if (canceledWeb) setTimeout(start, 0);
        else start();
        return;
      }

      const voice = await waitForWebVoice(synthesis, options.locale);
      if (!valid()) return;
      if (options.locale === 'bn' && !voice) {
        finish(undefined, 'banglaVoiceUnavailable');
        return;
      }
      speakQueue(synthesis, web.SpeechSynthesisUtterance, voice, lang)();
      return;
    }

    const native = nativeSpeech();
    if (!native) {
      finish(undefined, 'failed');
      return;
    }
    const voice = await resolveNativeVoice(native, options.locale);
    if (!valid()) return;
    if (options.locale === 'bn' && !voice) {
      finish(undefined, 'banglaVoiceUnavailable');
      return;
    }

    native.speak(chunks.join(' '), {
      language: lang,
      ...(voice ? { voice: voice.identifier } : {}),
      rate: 0.98,
      pitch: 1,
      onStart: () => {
        if (valid() && !startNotified) {
          startNotified = true;
          options.onStart?.();
        }
      },
      onDone: () => finish(options.onDone),
      onStopped: () => finish(options.onDone),
      onError: () => finish(undefined, 'failed'),
    });
  } catch (error) {
    warnWebError(error instanceof Error ? error.message : 'speak', null, chunks[0]?.length ?? 0, error);
    finish(undefined, 'failed');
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
  const [error, setError] = useState<VoiceOutputErrorCode | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stopSpeaking();
    };
  }, []);

  const speak = useCallback((text: string, locale: Locale) => {
    setError(null);
    void speakText(text, {
      locale,
      onError: (code) => {
        if (mounted.current) setError(code);
      },
    });
  }, []);

  const stop = useCallback(() => {
    stopSpeaking();
  }, []);

  return { speaking, supported: isVoiceOutputSupported(), error, speak, stop };
}
