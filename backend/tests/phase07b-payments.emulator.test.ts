import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, it } from 'node:test';

import express from 'express';
import { once } from 'node:events';
import type { Server as NetServer } from 'node:net';

import { deleteApp as deleteAdminApp } from 'firebase-admin/app';
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, type Auth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  setDoc,
  type Firestore,
} from 'firebase/firestore';

import type { FirebaseAdminServices } from '../src/config/firebase';
import type { ProductPayload } from '../../src/features/farmer/schemas';
import { createPaymentsRouter } from '../src/routes/payments';
import { errorHandler } from '../src/middleware/error';
import { computeCallbackVerificationToken } from '../src/services/payments';

const PROJECT_ID = 'demo-agroconnect';
const AUTH_HOST = '127.0.0.1:9099';
const FIRESTORE_HOST = '127.0.0.1';
const FIRESTORE_PORT = 8080;

const firebaseConfig = {
  apiKey: 'emulator-api-key',
  authDomain: `${PROJECT_ID}.firebaseapp.com`,
  projectId: PROJECT_ID,
  appId: '1:000000000000:web:emulator-phase7b',
};

type Role = 'farmer' | 'buyer' | 'admin';
type TestUser = { app: FirebaseApp; auth: Auth; firestore: Firestore; uid: string; token: string };

let server: NetServer;
let baseUrl: string;
let admin: FirebaseAdminServices;
const clientApps: FirebaseApp[] = [];

async function registerUser(label: string, role: Role): Promise<TestUser> {
  const app = initializeApp(firebaseConfig, `${label}-${randomUUID()}`);
  clientApps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${AUTH_HOST}`, { disableWarnings: true });
  const firestore = getFirestore(app);
  connectFirestoreEmulator(firestore, FIRESTORE_HOST, FIRESTORE_PORT);

  const email = `${label}-${randomUUID()}@example.com`;
  const credential = await createUserWithEmailAndPassword(auth, email, 'phase7b-password-123');
  const uid = credential.user.uid;
  const timestamp = new Date().toISOString();
  const profile = {
    uid,
    email,
    displayName: label,
    role,
    isVerified: false,
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  if (role === 'admin') {
    await admin.auth.setCustomUserClaims(uid, { admin: true, role: 'admin' });
    await admin.firestore.collection('users').doc(uid).set(profile);
  } else {
    await setDoc(doc(firestore, 'users', uid), profile);
  }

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

async function json(response: Response): Promise<any> {
  return response.json();
}

async function errorCode(response: Response): Promise<string> {
  return ((await response.json()) as { error: { code: string } }).error.code;
}

function productPayload(overrides: Partial<ProductPayload> = {}): ProductPayload {
  return {
    id: randomUUID(),
    name: { bn: 'চাল', en: 'Rice' },
    category: 'rice',
    description: { bn: 'দেশি চাল', en: 'Local rice' },
    price: 100,
    unit: 'kg',
    stock: 10,
    lowStockThreshold: 2,
    minOrderQty: 1,
    harvestDate: '2026-11-01',
    harvestInfo: { district: 'Dhaka', variety: 'BR-11' },
    images: [],
    status: 'active',
    ...overrides,
  };
}

async function createProduct(farmer: TestUser, overrides: Partial<ProductPayload> = {}): Promise<ProductPayload> {
  const payload = productPayload(overrides);
  const { getFirebaseAdmin } = await import('../src/config/firebase.js');
  const now = new Date().toISOString();
  await getFirebaseAdmin().firestore.collection('products').doc(payload.id).set({
    ...payload,
    sellerId: farmer.uid,
    ratingSummary: { average: 0, count: 0 },
    deleted: false,
    createdAt: now,
    updatedAt: now,
  });
  return payload;
}

async function addToCart(buyer: TestUser, productId: string, quantity: number): Promise<void> {
  const { getFirebaseAdmin } = await import('../src/config/firebase.js');
  const ref = getFirebaseAdmin().firestore.collection('carts').doc(buyer.uid);
  const snap = await ref.get();
  const items = snap.exists ? (snap.data()?.items ?? []) : [];
  items.push({ productId, sellerId: (await getFirebaseAdmin().firestore.collection('products').doc(productId).get()).get('sellerId'), quantity, addedAt: new Date().toISOString() });
  await ref.set({ buyerId: buyer.uid, items, updatedAt: new Date().toISOString() }, { merge: true });
}

async function checkout(buyer: TestUser) {
  const { createOrderCheckout } = await import('../src/services/order.js');
  return createOrderCheckout(buyer.uid, {
    checkoutId: randomUUID(),
    deliveryAddress: {
      addressLine: '12 Farm Road, Mirpur-1',
      district: 'Dhaka',
      phoneNumber: '+8801712345678',
      latitude: 23.8103,
      longitude: 90.4125,
    },
  } as any);
}

async function acceptOrder(farmer: TestUser, orderId: string) {
  const { acceptFarmerOrder } = await import('../src/services/order.js');
  return acceptFarmerOrder(farmer.uid, orderId);
}

function isPermissionDenied(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && (error as { code?: string }).code === 'permission-denied');
}

before(async () => {
  process.env.FIREBASE_PROJECT_ID = PROJECT_ID;
  process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_HOST;
  process.env.FIRESTORE_EMULATOR_HOST = `${FIRESTORE_HOST}:${FIRESTORE_PORT}`;

  const { getFirebaseAdmin } = await import('../src/config/firebase.js');
  admin = getFirebaseAdmin();

  const app = express();
  app.use(express.json());
  app.use('/api/payments', createPaymentsRouter());
  app.use(errorHandler);
  server = app.listen(0);
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});

after(async () => {
  for (const app of clientApps.splice(0)) await deleteApp(app);
  if (admin) await deleteAdminApp(admin.app);
  if (server) {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

describe('Phase 07B payments emulator verification', () => {
  it('happy path: initiate -> verified callback -> paid order + delivery job + history + refund', async () => {
    const farmer = await registerUser('p7b-farmer', 'farmer');
    const buyer = await registerUser('p7b-buyer', 'buyer');
    const adminUser = await registerUser('p7b-admin', 'admin');

    const product = await createProduct(farmer, { price: 100, stock: 10 });
    await addToCart(buyer, product.id, 2);
    const checkoutResult = await checkout(buyer);
    const order = checkoutResult.orders[0];
    await acceptOrder(farmer, order.id);

    const initiateRes = await fetchAs('/api/payments/initiate', buyer.token, {
      method: 'POST',
      body: JSON.stringify({
        orderId: order.id,
        provider: 'bkash',
        idempotencyKey: randomUUID(),
      }),
    });
    assert.equal(initiateRes.status, 201, await initiateRes.clone().text());
    const initiated = await json(initiateRes);
    assert.equal(initiated.payment.status, 'initiated');
    assert.equal(initiated.payment.provider, 'bkash');
    assert.equal(initiated.payment.amount, 200);
    assert.ok(initiated.payment.deliveryFee > 0);
    assert.equal(initiated.payment.totalCharge, initiated.payment.amount + initiated.payment.deliveryFee);
    assert.equal(initiated.gateway.mode, 'test_double');

    // calculateDeliveryFee() was applied before verification (stored on payment).
    const fee = initiated.payment.deliveryFee;
    assert.equal(typeof fee, 'number');

    const token = computeCallbackVerificationToken({
      provider: 'bkash',
      orderId: order.id,
      gatewayReference: initiated.payment.gatewayReference,
      providerPaymentId: 'pg_test_123',
      idempotencyKey: initiated.payment.idempotencyKey,
    });

    const callbackRes = await fetch(`${baseUrl}/api/payments/callback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: 'bkash',
        gatewayReference: initiated.payment.gatewayReference,
        providerPaymentId: 'pg_test_123',
        idempotencyKey: initiated.payment.idempotencyKey,
        verificationToken: token,
      }),
    });
    assert.equal(callbackRes.status, 200, await callbackRes.clone().text());
    const verified = await json(callbackRes);
    assert.equal(verified.payment.status, 'verified');
    assert.equal(verified.order.status, 'paid');
    assert.equal(verified.idempotent, false);
    assert.equal(verified.deliveryJobCreated, true);
    assert.equal(verified.order.deliveryFee, fee);

    // Idempotent callback replay.
    const replay = await fetch(`${baseUrl}/api/payments/callback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: 'bkash',
        gatewayReference: initiated.payment.gatewayReference,
        providerPaymentId: 'pg_test_123',
        idempotencyKey: initiated.payment.idempotencyKey,
        verificationToken: token,
      }),
    });
    assert.equal(replay.status, 200);
    const replayBody = await json(replay);
    assert.equal(replayBody.idempotent, true);
    assert.equal(replayBody.order.status, 'paid');

    // Delivery job exists (created only after paid transition).
    const jobsSnap = await admin.firestore.collection('deliveryJobs').where('orderId', '==', order.id).get();
    assert.equal(jobsSnap.size, 1);
    assert.equal(jobsSnap.docs[0].get('orderStatus'), 'paid');

    // Transaction history.
    const buyerHistory = await fetchAs('/api/payments/history', buyer.token);
    assert.equal(buyerHistory.status, 200);
    const buyerHistoryBody = await json(buyerHistory);
    assert.equal(buyerHistoryBody.total, 1);
    assert.equal(buyerHistoryBody.items[0].status, 'verified');

    const farmerHistory = await fetchAs('/api/payments/history', farmer.token);
    assert.equal(farmerHistory.status, 200);
    const farmerHistoryBody = await json(farmerHistory);
    assert.equal(farmerHistoryBody.total, 1);

    const adminHistory = await fetchAs('/api/payments/history', adminUser.token);
    assert.equal(adminHistory.status, 200);

    // Refund/cancellation for paid order.
    const refundRes = await fetchAs(`/api/payments/${initiated.payment.id}/refund`, buyer.token, {
      method: 'POST',
      body: JSON.stringify({ reason: 'Buyer requested cancellation before dispatch' }),
    });
    assert.equal(refundRes.status, 200, await refundRes.clone().text());
    const refunded = await json(refundRes);
    assert.equal(refunded.payment.status, 'refunded');
    assert.equal(refunded.order.status, 'cancelled');
    assert.equal(refunded.idempotent, false);

    const refundReplay = await fetchAs(`/api/payments/${initiated.payment.id}/refund`, buyer.token, {
      method: 'POST',
      body: JSON.stringify({ reason: 'Buyer requested cancellation before dispatch' }),
    });
    assert.equal(refundReplay.status, 200);
    assert.equal((await json(refundReplay)).idempotent, true);
  });

  it('rejects invalid callback signature and does not mark order paid', async () => {
    const farmer = await registerUser('p7b-farmer-bad', 'farmer');
    const buyer = await registerUser('p7b-buyer-bad', 'buyer');
    const product = await createProduct(farmer, { price: 50, stock: 5 });
    await addToCart(buyer, product.id, 1);
    const checkoutResult = await checkout(buyer);
    const order = checkoutResult.orders[0];
    await acceptOrder(farmer, order.id);

    const initiateRes = await fetchAs('/api/payments/initiate', buyer.token, {
      method: 'POST',
      body: JSON.stringify({ orderId: order.id, provider: 'nagad', idempotencyKey: randomUUID() }),
    });
    const initiated = await json(initiateRes);

    const bad = await fetch(`${baseUrl}/api/payments/callback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: 'nagad',
        gatewayReference: initiated.payment.gatewayReference,
        providerPaymentId: 'pg_bad',
        idempotencyKey: initiated.payment.idempotencyKey,
        verificationToken: 'f'.repeat(64),
      }),
    });
    assert.equal(bad.status, 403);
    assert.equal(await errorCode(bad), 'INVALID_CALLBACK_SIGNATURE');

    const orderSnap = await admin.firestore.collection('orders').doc(order.id).get();
    assert.equal(orderSnap.get('status'), 'accepted');
    const paymentSnap = await admin.firestore.collection('payments').doc(initiated.payment.id).get();
    assert.equal(paymentSnap.get('status'), 'failed');
  });

  it('enforces auth/role/validation and direct-write denial', async () => {
    const farmer = await registerUser('p7b-farmer-auth', 'farmer');
    const buyer = await registerUser('p7b-buyer-auth', 'buyer');
    const otherBuyer = await registerUser('p7b-buyer-other', 'buyer');

    const noAuth = await fetch(`${baseUrl}/api/payments/history`);
    assert.equal(noAuth.status, 401);

    const badBody = await fetchAs('/api/payments/initiate', buyer.token, {
      method: 'POST',
      body: JSON.stringify({ provider: 'bkash' }),
    });
    assert.equal(badBody.status, 400);
    assert.equal(await errorCode(badBody), 'VALIDATION_ERROR');

    const farmerInitiate = await fetchAs('/api/payments/initiate', farmer.token, {
      method: 'POST',
      body: JSON.stringify({ orderId: 'x', provider: 'bkash', idempotencyKey: randomUUID() }),
    });
    assert.equal(farmerInitiate.status, 403);

    // Buyer cannot read another buyer's payment.
    const product = await createProduct(farmer, { price: 70, stock: 5 });
    await addToCart(buyer, product.id, 1);
    const checkoutResult = await checkout(buyer);
    const order = checkoutResult.orders[0];
    await acceptOrder(farmer, order.id);
    const initiateRes = await fetchAs('/api/payments/initiate', buyer.token, {
      method: 'POST',
      body: JSON.stringify({ orderId: order.id, provider: 'bkash', idempotencyKey: randomUUID() }),
    });
    const initiated = await json(initiateRes);

    const otherRead = await fetchAs(`/api/payments/${initiated.payment.id}`, otherBuyer.token);
    assert.equal(otherRead.status, 404);

    // Firestore rules deny direct client writes to payments (existing rule).
    await assert.rejects(
      setDoc(doc(otherBuyer.firestore, 'payments', `hack-${randomUUID()}`), {
        orderId: order.id,
        buyerId: otherBuyer.uid,
        status: 'verified',
      }),
      (error: unknown) => isPermissionDenied(error),
    );
  });
});
