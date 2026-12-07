import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { resolveApiBaseUrl } from './apiBaseUrl';

describe('development web API base URL resolution', () => {
  it('falls back to the Expo Web hostname and the default backend port when empty', () => {
    assert.deepEqual(
      resolveApiBaseUrl({
        configuredUrl: '',
        isDev: true,
        isWeb: true,
        hostname: '192.168.1.20',
      }),
      { baseUrl: 'http://192.168.1.20:4000', fallbackApplied: true },
    );
    assert.deepEqual(
      resolveApiBaseUrl({ configuredUrl: '   ', isDev: true, isWeb: true, hostname: '' }),
      { baseUrl: 'http://localhost:4000', fallbackApplied: true },
    );
  });

  it('rewrites the Android-emulator host to the browser host and preserves the configured port', () => {
    assert.deepEqual(
      resolveApiBaseUrl({
        configuredUrl: 'http://10.0.2.2:4567/',
        isDev: true,
        isWeb: true,
        hostname: 'localhost',
      }),
      { baseUrl: 'http://localhost:4567', fallbackApplied: true },
    );
    assert.deepEqual(
      resolveApiBaseUrl({
        configuredUrl: 'http://10.0.2.2',
        isDev: true,
        isWeb: true,
        hostname: '127.0.0.1',
        defaultPort: 4100,
      }),
      { baseUrl: 'http://127.0.0.1:4100', fallbackApplied: true },
    );
    assert.deepEqual(
      resolveApiBaseUrl({
        configuredUrl: '10.0.2.2:4567',
        isDev: true,
        isWeb: true,
        hostname: 'localhost',
      }),
      { baseUrl: 'http://localhost:4567', fallbackApplied: true },
    );
    assert.deepEqual(
      resolveApiBaseUrl({
        configuredUrl: 'https://10.0.2.2:4000',
        isDev: true,
        isWeb: true,
        hostname: 'localhost',
      }),
      { baseUrl: 'http://localhost:4000', fallbackApplied: true },
    );
  });

  it('keeps a usable configured URL and only removes trailing slashes', () => {
    assert.deepEqual(
      resolveApiBaseUrl({
        configuredUrl: 'http://127.0.0.1:4000///',
        isDev: true,
        isWeb: true,
        hostname: 'localhost',
      }),
      { baseUrl: 'http://127.0.0.1:4000', fallbackApplied: false },
    );
  });

  it('never rewrites production or native development values', () => {
    assert.deepEqual(
      resolveApiBaseUrl({
        configuredUrl: 'http://10.0.2.2:4000/',
        isDev: false,
        isWeb: true,
        hostname: 'localhost',
      }),
      { baseUrl: 'http://10.0.2.2:4000/', fallbackApplied: false },
    );
    assert.deepEqual(
      resolveApiBaseUrl({
        configuredUrl: '',
        isDev: true,
        isWeb: false,
        hostname: 'localhost',
      }),
      { baseUrl: '', fallbackApplied: false },
    );
  });
});
