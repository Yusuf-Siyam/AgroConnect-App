import assert from 'node:assert/strict';
import { once } from 'node:events';
import type { AddressInfo, Server } from 'node:net';
import { after, before, describe, it } from 'node:test';

import { isCorsOriginAllowed } from './cors';

let server: Server;
let baseUrl: string;

before(async () => {
  process.env.NODE_ENV = 'development';
  const { createApp } = await import('../app.js');
  server = createApp().listen(0);
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  if (!server) return;
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

describe('CORS origin policy', () => {
  it('reflects local Expo web origins on 8081 and fallback ports in development', async () => {
    for (const origin of [
      'http://localhost:8081',
      'http://127.0.0.1:8081',
      'http://localhost:8082',
      'http://127.0.0.1:8082',
    ]) {
      const response = await fetch(`${baseUrl}/api/health`, { headers: { Origin: origin } });
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('access-control-allow-origin'), origin);
    }
  });

  it('answers the authenticated-request preflight from a local Expo web origin', async () => {
    const origin = 'http://localhost:8082';
    const response = await fetch(`${baseUrl}/api/products/stats`, {
      method: 'OPTIONS',
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'authorization',
      },
    });

    assert.equal(response.status, 204);
    assert.equal(response.headers.get('access-control-allow-origin'), origin);
    assert.match(response.headers.get('access-control-allow-methods') ?? '', /GET/);
    assert.match(response.headers.get('access-control-allow-headers') ?? '', /authorization/i);
  });

  it('allows configured production origins and rejects every unlisted origin', () => {
    const configured = ['https://app.agroconnect.example'];

    assert.equal(isCorsOriginAllowed('https://app.agroconnect.example', 'production', configured), true);
    assert.equal(isCorsOriginAllowed('https://evil.example', 'production', configured), false);
    assert.equal(isCorsOriginAllowed('http://localhost:8082', 'production', configured), false);
    assert.equal(isCorsOriginAllowed('http://127.0.0.1:8082', 'production', configured), false);
  });

  it('allows local web ports only outside production', () => {
    assert.equal(isCorsOriginAllowed('http://localhost:8082', 'development', []), true);
    assert.equal(isCorsOriginAllowed('http://127.0.0.1:8082', 'test', []), true);
    assert.equal(isCorsOriginAllowed('http://localhost', 'development', []), true);
    assert.equal(isCorsOriginAllowed('https://evil.example', 'development', []), false);
    assert.equal(isCorsOriginAllowed(undefined, 'production', []), true);
  });
});
