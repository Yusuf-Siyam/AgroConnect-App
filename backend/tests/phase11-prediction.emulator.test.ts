import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Server as NetServer } from 'node:net';
import { after, before, describe, it } from 'node:test';

import { deleteApp as deleteAdminApp } from 'firebase-admin/app';
import { FieldValue } from 'firebase-admin/firestore';
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, type Auth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  doc,
  getFirestore,
  setDoc,
  type Firestore,
} from 'firebase/firestore';

import type { FirebaseAdminServices } from '../src/config/firebase';

const PROJECT_ID = 'demo-agroconnect';
const AUTH_HOST = '127.0.0.1:9099';
const FIRESTORE_HOST = '127.0.0.1';
const FIRESTORE_PORT = 8080;
const firebaseConfig = {
  apiKey: 'emulator-api-key',
  authDomain: `${PROJECT_ID}.firebaseapp.com`,
  projectId: PROJECT_ID,
  appId: '1:000000000000:web:emulator-phase11-prediction',
};

type TestUser = { app: FirebaseApp; auth: Auth; firestore: Firestore; uid: string; token: string };

let server: NetServer;
let baseUrl: string;
let adminServices: FirebaseAdminServices;
let farmer: TestUser;
let buyer: TestUser;
let crop: string;
let district: string;
const clientApps: FirebaseApp[] = [];

async function registerUser(label: string, role: 'farmer' | 'buyer'): Promise<TestUser> {
  const app = initializeApp(firebaseConfig, `${label}-${randomUUID()}`);
  clientApps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${AUTH_HOST}`, { disableWarnings: true });
  const firestore = getFirestore(app);
  connectFirestoreEmulator(firestore, FIRESTORE_HOST, FIRESTORE_PORT);

  const email = `${label}-${randomUUID()}@example.com`;
  const credential = await createUserWithEmailAndPassword(auth, email, 'phase11-password-123');
  const uid = credential.user.uid;
  const timestamp = new Date().toISOString();
  await setDoc(doc(firestore, 'users', uid), {
    uid,
    email,
    displayName: label,
    role,
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  return { app, auth, firestore, uid, token: await credential.user.getIdToken(true) };
}

function fetchAs(path: string, token?: string, init?: RequestInit): Promise<Response> {
  return fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
}

function isoDay(daysAgo: number): string {
  return new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 10);
}

before(async () => {
  process.env.FIREBASE_PROJECT_ID = PROJECT_ID;
  process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_HOST;
  process.env.FIRESTORE_EMULATOR_HOST = `${FIRESTORE_HOST}:${FIRESTORE_PORT}`;

  const { createApp } = await import('../src/app.js');
  const { getFirebaseAdmin } = await import('../src/config/firebase.js');
  adminServices = getFirebaseAdmin();

  server = createApp().listen(0);
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;

  farmer = await registerUser('p11-prediction-farmer', 'farmer');
  buyer = await registerUser('p11-prediction-buyer', 'buyer');
  crop = `Prediction Crop ${randomUUID()}`;
  district = `Prediction District ${randomUUID()}`;

  const batch = adminServices.firestore.batch();
  for (let index = 0; index < 21; index += 1) {
    const reference = adminServices.firestore.collection('priceHistory').doc(randomUUID());
    batch.set(reference, {
      id: reference.id,
      crop,
      district,
      date: isoDay(25 - index),
      price: 60 + index * 0.5,
      unit: 'kg',
      source: 'District market office observation',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
  await batch.commit();
});

after(async () => {
  for (const app of clientApps.splice(0)) await deleteApp(app);
  if (adminServices) await deleteAdminApp(adminServices.app);
  if (server) {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

describe('Phase 11 crop price prediction emulator verification', () => {
  it('returns a bounded advisory range from stored observations only', async () => {
    const response = await fetchAs(
      `/api/market/prediction?crop=${encodeURIComponent(crop)}&district=${encodeURIComponent(district)}`,
      farmer.token,
    );
    assert.equal(response.status, 200, await response.clone().text());
    const body = (await response.json()) as {
      sufficientData: boolean;
      sampleCount: number;
      unit: string;
      points: Array<{ date: string; low: number; high: number }>;
      advisory: string;
      reason?: string;
      latestObservedPrice: number;
    };

    assert.equal(body.sufficientData, true);
    assert.equal(body.reason, undefined);
    assert.equal(body.sampleCount, 21);
    assert.equal(body.unit, 'kg');
    assert.equal(body.advisory, 'indicative_only');
    assert.equal(body.points.length, 7);
    assert.ok(body.latestObservedPrice > 0);
    assert.ok(body.points.every((point) => point.low <= point.high));
  });

  it('withholds predicted numbers when there is no matching stored history', async () => {
    const response = await fetchAs(
      `/api/market/prediction?crop=${encodeURIComponent(`Missing ${randomUUID()}`)}&district=Dhaka`,
      farmer.token,
    );
    assert.equal(response.status, 200, await response.clone().text());
    const body = (await response.json()) as {
      sufficientData: boolean;
      reason?: string;
      points: unknown[];
      movingAverage: number | null;
    };
    assert.equal(body.sufficientData, false);
    assert.equal(body.reason, 'insufficient_data');
    assert.deepEqual(body.points, []);
    assert.equal(body.movingAverage, null);
  });

  it('validates query parameters, requires authentication and denies other roles', async () => {
    const badQuery = await fetchAs(
      `/api/market/prediction?crop=${encodeURIComponent(crop)}&district=Dhaka&unit=invalid`,
      farmer.token,
    );
    assert.equal(badQuery.status, 400);
    assert.equal(((await badQuery.json()) as { error: { code: string } }).error.code, 'VALIDATION_ERROR');

    const missingDistrict = await fetchAs(
      `/api/market/prediction?crop=${encodeURIComponent(crop)}`,
      farmer.token,
    );
    assert.equal(missingDistrict.status, 400);

    const unauthenticated = await fetchAs(
      `/api/market/prediction?crop=${encodeURIComponent(crop)}&district=Dhaka`,
    );
    assert.equal(unauthenticated.status, 401);

    const forbidden = await fetchAs(
      `/api/market/prediction?crop=${encodeURIComponent(crop)}&district=Dhaka`,
      buyer.token,
    );
    assert.equal(forbidden.status, 403);
  });

  it('keeps direct client writes to priceHistory denied', async () => {
    await assert.rejects(
      setDoc(doc(farmer.firestore, 'priceHistory', randomUUID()), {
        crop,
        district,
        date: isoDay(1),
        price: 1,
        unit: 'kg',
        source: 'client',
      }),
      (error: { code?: string }) => error.code === 'permission-denied',
    );
  });
});
