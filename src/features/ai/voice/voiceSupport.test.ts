import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { resolveVoiceInputSupport, resolveVoiceOutputSupport } from './voiceSupport';

describe('voice environment fallback', () => {
  it('reports no input support when neither Web Speech nor a native module exists', () => {
    assert.equal(
      resolveVoiceInputSupport({
        platform: 'web',
        hasWebSpeech: false,
        nativeModuleAvailable: false,
      }),
      'none',
    );
    assert.equal(
      resolveVoiceInputSupport({
        platform: 'android',
        hasWebSpeech: false,
        nativeModuleAvailable: false,
      }),
      'none',
    );
    assert.equal(
      resolveVoiceInputSupport({
        platform: 'unknown',
        hasWebSpeech: true,
        nativeModuleAvailable: true,
      }),
      'none',
    );
  });

  it('chooses Web Speech on web and the native module only on mobile', () => {
    assert.equal(
      resolveVoiceInputSupport({ platform: 'web', hasWebSpeech: true, nativeModuleAvailable: false }),
      'web',
    );
    assert.equal(
      resolveVoiceInputSupport({ platform: 'ios', hasWebSpeech: false, nativeModuleAvailable: true }),
      'native',
    );
    assert.equal(
      resolveVoiceInputSupport({ platform: 'android', hasWebSpeech: false, nativeModuleAvailable: true }),
      'native',
    );
  });

  it('reports output support only when an engine is present', () => {
    assert.equal(resolveVoiceOutputSupport({ hasWebSpeech: false, hasNativeSpeech: false }), false);
    assert.equal(resolveVoiceOutputSupport({ hasWebSpeech: true, hasNativeSpeech: false }), true);
    assert.equal(resolveVoiceOutputSupport({ hasWebSpeech: false, hasNativeSpeech: true }), true);
  });
});
