import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { Locale } from '@/types/locale';

import {
  getVoiceInputSupport,
  startVoiceInput,
  type VoiceInputErrorCode,
  type VoiceInputHandle,
} from './voiceInput';

/**
 * One-shot dictation for a text field. Results are only delivered to
 * `onResult`; the caller must keep them editable and never auto-send.
 */
export function useVoiceInput({
  locale,
  onResult,
}: {
  locale: Locale;
  onResult: (text: string) => void;
}) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<VoiceInputErrorCode | null>(null);
  const handle = useRef<VoiceInputHandle | null>(null);
  const mounted = useRef(true);

  const support = useMemo(() => getVoiceInputSupport(), []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      handle.current?.abort();
      handle.current = null;
    };
  }, []);

  const stop = useCallback(() => {
    handle.current?.stop();
    handle.current = null;
    setListening(false);
  }, []);

  const start = useCallback(() => {
    if (handle.current) {
      stop();
      return;
    }
    setError(null);
    if (support === 'none') {
      setError('unsupported');
      return;
    }
    setListening(true);
    const created = startVoiceInput({
      locale,
      onResult: (text) => {
        onResult(text);
      },
      onError: (code) => {
        if (!mounted.current) return;
        setError(code);
        setListening(false);
        handle.current = null;
      },
      onEnd: () => {
        if (!mounted.current) return;
        setListening(false);
        handle.current = null;
      },
    });
    handle.current = created;
    if (!created) setListening(false);
  }, [locale, onResult, stop, support]);

  const clearError = useCallback(() => setError(null), []);

  return { listening, support, error, start, stop, clearError };
}
