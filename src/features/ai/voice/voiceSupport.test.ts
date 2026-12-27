import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { splitSpeechChunks } from './speechChunks';
import { speechErrorToCode, voiceOutputErrorKey } from './voiceOutputErrors';
import {
  resolveSpeechVoice,
  resolveVoiceInputSupport,
  resolveVoiceOutputSupport,
} from './voiceSupport';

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

  it('prefers bn-BD, then bn-IN, then any Bengali voice', () => {
    const voices = [
      { language: 'en-US', id: 'en' },
      { language: 'bn-IN', id: 'bn-in' },
      { language: 'bn-BD', id: 'bn-bd' },
    ];
    assert.equal(resolveSpeechVoice(voices, 'bn')?.id, 'bn-bd');
    assert.equal(resolveSpeechVoice([voices[0], voices[1]], 'bn')?.id, 'bn-in');
    assert.equal(resolveSpeechVoice([{ language: 'bn_BD', id: 'underscore' }], 'bn')?.id, 'underscore');
  });

  it('never substitutes an English voice for Bangla', () => {
    assert.equal(resolveSpeechVoice([{ language: 'en-US', id: 'en' }], 'bn'), null);
    assert.equal(resolveSpeechVoice([{ language: 'en-GB', id: 'en-gb' }], 'bn'), null);
  });

  it('accepts Chrome `lang` voices and tolerates missing voice fields', () => {
    const chromeVoice = { lang: 'bn-BD', name: 'Bangla' };
    assert.equal(resolveSpeechVoice([chromeVoice], 'bn'), chromeVoice);
    assert.equal(
      resolveSpeechVoice([{ language: undefined, lang: undefined, name: undefined }], 'bn'),
      null,
    );
    assert.equal(resolveSpeechVoice([{ lang: 'en-US' }], 'bn'), null);
    assert.equal(resolveSpeechVoice(undefined, 'bn'), null);
  });

  it('does not throw on undefined speech text or error events', () => {
    assert.deepEqual(splitSpeechChunks(undefined as unknown as string), []);
    assert.equal(speechErrorToCode(undefined as unknown as string), 'failed');
  });

  it('splits long replies into sentence-aligned, bounded chunks', () => {
    const text = `${'প্রথম বাক্য। '.repeat(15)}\nSecond question? Third line!`;
    const chunks = splitSpeechChunks(text);
    assert.ok(chunks.length > 1);
    assert.ok(chunks.every((chunk) => chunk.length <= 170));
    assert.ok(chunks.some((chunk) => chunk.includes('প্রথম বাক্য।')));
    assert.ok(chunks.join(' ').includes('Third line!'));
  });

  it('maps normal stops and blocked auto-read separately from failures', () => {
    assert.equal(speechErrorToCode('canceled'), null);
    assert.equal(speechErrorToCode('interrupted'), null);
    assert.equal(speechErrorToCode('not-allowed'), 'notAllowed');
    assert.equal(speechErrorToCode('service-not-allowed'), 'notAllowed');
    assert.equal(speechErrorToCode(undefined), 'failed');
    assert.equal(voiceOutputErrorKey('notAllowed'), 'ai.voice.notAllowedTapListen');
  });
});
