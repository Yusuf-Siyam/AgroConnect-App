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
  appId: '1:000000000000:web:emulator-phase12-admin',
};

type Role = 'farmer' | 'buyer' | 'admin';
type TestUser = { app: FirebaseApp; auth: Auth; firestore: Firestore; uid: string; token: string };

let server: NetServer;
let baseUrl: string;
let adminServices: FirebaseAdminServices;
let admin: TestUser;
let roleOnlyAdmin: TestUser;
let farmer: TestUser;
let buyer: TestUser;
let productId: string;
let orderId: string;
let reportId: string;
const clientApps: FirebaseApp[] = [];

async function registerUser(label: string, role: Role, adminClaim: boolean): Promise<TestUser> {
  const app = initializeApp(firebaseConfig, `${label}-${randomUUID()}`);
  clientApps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${AUTH_HOST}`, { disableWarnings: true });
  const firestore = getFirestore(app);
  connectFirestoreEmulator(firestore, FIRESTORE_HOST, FIRESTORE_PORT);

  const email = `${label}-${randomUUID()}@example.com`;
  const credential = await createUserWithEmailAndPassword(auth, email, 'phase12-password-123');
  const uid = credential.user.uid;
  const timestamp = new Date().toISOString();
  // Admin-owned profile writes: the client is used only to verify locked rules.
  await adminServices.firestore.collection('users').doc(uid).set({
    uid,
    email,
    displayName: label,
    role,
    isVerified: role === 'admin',
    createdAt: timestamp,
    updatedAt: timestamp,
  });
  await adminServices.auth.setCustomUserClaims(
    uid,
    adminClaim ? { admin: true, role: 'admin' } : { role },
  );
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

async function errorCode(response: Response): Promise<string> {
  return ((await response.json()) as { error: { code: string } }).error.code;
}

async function assertPermissionDenied(promise: Promise<unknown>): Promise<void> {
  try {
    await promise;
    assert.fail('expected Firestore to deny the direct client write');
  } catch (error) {
    assert.match(String(error), /permission-denied/);
  }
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

  admin = await registerUser('p12-admin', 'admin', true);
  roleOnlyAdmin = await registerUser('p12-role-admin', 'admin', false);
  farmer = await registerUser('p12-farmer', 'farmer', false);
  buyer = await registerUser('p12-buyer', 'buyer', false);

  const productRef = adminServices.firestore.collection('products').doc(randomUUID());
  productId = productRef.id;
  await productRef.set({
    id: productId,
    sellerId: farmer.uid,
    name: { bn: 'পরীক্ষার পণ্য', en: `Phase12 Product ${productId}` },
    category: 'Vegetables',
    description: { bn: 'বিবরণ', en: 'Emulator fixture description' },
    price: 120,
    unit: 'kg',
    stock: 10,
    lowStockThreshold: 2,
    minOrderQty: 1,
    harvestDate: '2026-12-15',
    harvestInfo: { district: 'Dhaka', variety: 'Local' },
    images: [],
    status: 'active',
    ratingSummary: { average: 0, count: 0 },
    deleted: false,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  const orderRef = adminServices.firestore.collection('orders').doc(randomUUID());
  orderId = orderRef.id;
  await orderRef.set({
    id: orderId,
    buyerId: buyer.uid,
    sellerIds: [farmer.uid],
    items: [
      {
        productId,
        sellerId: farmer.uid,
        name: { bn: 'পরীক্ষার পণ্য', en: 'Phase12 Product' },
        quantity: 2,
        unitPrice: 120,
        unit: 'kg',
      },
    ],
    status: 'accepted',
    totalAmount: 240,
    deliveryFee: null,
    statusHistory: [],
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });
  await adminServices.firestore.collection('payments').doc(randomUUID()).set({
    orderId,
    sellerId: farmer.uid,
    amount: 240,
    status: 'completed',
  });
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

describe('Phase 12 admin governance emulator verification', () => {
  it('submits a complaint and lets an admin review, resolve and audit it', async () => {
    const created = await fetchAs('/api/reports', buyer.token, {
      method: 'POST',
      body: JSON.stringify({
        targetType: 'product',
        targetId: productId,
        reason: 'quality',
        details: 'The product photo does not match the delivered item.',
      }),
    });
    assert.equal(created.status, 201, await created.clone().text());
    const report = (await created.json()) as { id: string; status: string; reporterId: string };
    reportId = report.id;
    assert.equal(report.status, 'open');
    assert.equal(report.reporterId, buyer.uid);

    const listed = await fetchAs('/api/admin/reports?status=open', admin.token);
    assert.equal(listed.status, 200, await listed.clone().text());
    const list = (await listed.json()) as { total: number; items: Array<{ id: string }> };
    assert.ok(list.items.some((item) => item.id === reportId));

    const resolved = await fetchAs(`/api/admin/reports/${reportId}`, admin.token, {
      method: 'PATCH',
      body: JSON.stringify({
        status: 'resolved',
        resolutionNote: 'Reviewed with the farmer and closed locally.',
      }),
    });
    assert.equal(resolved.status, 200, await resolved.clone().text());
    assert.equal(((await resolved.json()) as { status: string }).status, 'resolved');

    const audit = await adminServices.firestore.collection('adminAuditLogs').get();
    assert.ok(
      audit.docs.some(
        (document) => document.get('targetId') === reportId && document.get('action') === 'report.resolved',
      ),
    );

    const auditResponse = await fetchAs('/api/admin/audit?action=report.resolved', admin.token);
    assert.equal(auditResponse.status, 200, await auditResponse.clone().text());
    const auditBody = (await auditResponse.json()) as { items: Array<{ targetId: string }> };
    assert.ok(auditBody.items.some((item) => item.targetId === reportId));
  });

  it('verifies users, moderates products and hides them from the marketplace', async () => {
    const before = await fetchAs(
      `/api/marketplace/products?search=${encodeURIComponent(productId)}`,
      buyer.token,
    );
    assert.equal(before.status, 200);
    assert.ok(((await before.json()) as { items: unknown[] }).items.length > 0);

    const verification = await fetchAs(`/api/admin/users/${buyer.uid}/verification`, admin.token, {
      method: 'PATCH',
      body: JSON.stringify({ isVerified: true }),
    });
    assert.equal(verification.status, 200, await verification.clone().text());
    const verifiedUser = (await verification.json()) as Record<string, unknown>;
    assert.equal('email' in verifiedUser, false);
    assert.equal('phoneNumber' in verifiedUser, false);
    assert.equal(
      (await adminServices.firestore.collection('users').doc(buyer.uid).get()).get('isVerified'),
      true,
    );

    const users = await fetchAs('/api/admin/users?verified=true', admin.token);
    assert.equal(users.status, 200);
    const userBody = JSON.parse(await users.clone().text()) as { items: Array<Record<string, unknown>> };
    assert.ok(userBody.items.some((item) => item.uid === buyer.uid));
    assert.ok(userBody.items.every((item) => !('email' in item) && !('phoneNumber' in item)));

    const moderation = await fetchAs(`/api/admin/products/${productId}/moderation`, admin.token, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'hidden', reason: 'Listing needs review' }),
    });
    assert.equal(moderation.status, 200, await moderation.clone().text());
    assert.equal(
      ((await moderation.json()) as { moderation: { status: string } }).moderation.status,
      'hidden',
    );

    const after = await fetchAs(
      `/api/marketplace/products?search=${encodeURIComponent(productId)}`,
      buyer.token,
    );
    assert.equal(after.status, 200);
    assert.deepEqual(((await after.json()) as { items: unknown[] }).items, []);
  });

  it('monitors orders, analytics and the overview with aggregated non-private data', async () => {
    const overview = await fetchAs('/api/admin/overview', admin.token);
    assert.equal(overview.status, 200, await overview.clone().text());
    const overviewBody = (await overview.json()) as { orders: number; hiddenProducts: number };
    assert.ok(overviewBody.orders >= 1);
    assert.ok(overviewBody.hiddenProducts >= 1);

    const orders = await fetchAs('/api/admin/orders', admin.token);
    assert.equal(orders.status, 200);
    assert.ok(
      ((await orders.json()) as { items: Array<{ id: string }> }).items.some(
        (item) => item.id === orderId,
      ),
    );

    const detail = await fetchAs(`/api/admin/orders/${orderId}`, admin.token);
    assert.equal(detail.status, 200);
    assert.equal(((await detail.json()) as { id: string }).id, orderId);

    const analytics = await fetchAs('/api/admin/analytics', admin.token);
    assert.equal(analytics.status, 200, await analytics.clone().text());
    const summary = (await analytics.json()) as {
      users: { total: number; byRole: Record<string, number> };
      orders: { total: number; revenue: number };
      reports: Record<string, number>;
    };
    assert.ok(summary.users.total >= 4);
    assert.ok(summary.users.byRole.admin >= 2);
    assert.ok(summary.orders.total >= 1);
    assert.ok(summary.orders.revenue >= 240);
    assert.ok(summary.reports.resolved >= 1);
    assert.equal('phoneNumber' in summary, false);
  });

  it('rejects invalid input, missing tokens, wrong roles and missing admin claim', async () => {
    const badReport = await fetchAs('/api/reports', buyer.token, {
      method: 'POST',
      body: JSON.stringify({ targetType: 'product', reason: 'quality', details: 'too short' }),
    });
    assert.equal(badReport.status, 400);
    assert.equal(await errorCode(badReport), 'VALIDATION_ERROR');

    const badQuery = await fetchAs('/api/admin/users?limit=101', admin.token);
    assert.equal(badQuery.status, 400);
    assert.equal(await errorCode(badQuery), 'VALIDATION_ERROR');

    const noReason = await fetchAs(`/api/admin/products/${productId}/moderation`, admin.token, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'hidden' }),
    });
    assert.equal(noReason.status, 400);

    const noNote = await fetchAs(`/api/admin/reports/${reportId}`, admin.token, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'resolved' }),
    });
    assert.equal(noNote.status, 400);

    assert.equal((await fetchAs('/api/admin/overview')).status, 401);
    assert.equal((await fetchAs('/api/reports')).status, 401);
    assert.equal((await fetchAs('/api/admin/overview', farmer.token)).status, 403);
    assert.equal((await fetchAs('/api/admin/products', buyer.token)).status, 403);
    assert.equal((await fetchAs('/api/admin/overview', roleOnlyAdmin.token)).status, 403);
  });

  it('keeps governance collections locked to backend writes', async () => {
    await assertPermissionDenied(
      setDoc(doc(buyer.firestore, 'reports', randomUUID()), {
        reporterId: buyer.uid,
        status: 'open',
      }),
    );
    await assertPermissionDenied(
      setDoc(doc(buyer.firestore, 'productModerations', randomUUID()), {
        productId,
        status: 'approved',
      }),
    );
    await assertPermissionDenied(
      setDoc(doc(buyer.firestore, 'adminAuditLogs', randomUUID()), {
        action: 'fake',
        actorId: buyer.uid,
      }),
    );
  });
});
