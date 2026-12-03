import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo, Server } from 'node:net';
import { after, before, describe, it } from 'node:test';

import { deleteApp as deleteAdminApp } from 'firebase-admin/app';
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, type Auth } from 'firebase/auth';
import {
  connectFirestoreEmulator,
  doc,
  getDoc,
  getFirestore,
  serverTimestamp,
  setDoc,
  type Firestore,
} from 'firebase/firestore';

import type { FirebaseAdminServices } from '../src/config/firebase';
import { createCloudinaryTestService } from '../src/services/cloudinary.testDouble';
import { resetCloudinaryService, setCloudinaryService } from '../src/services/cloudinary';
import type { ProductPayload } from '../../src/features/farmer/schemas';

const PROJECT_ID = 'demo-agroconnect';
const AUTH_HOST = '127.0.0.1:9099';
const FIRESTORE_HOST = '127.0.0.1';
const FIRESTORE_PORT = 8080;
const STORAGE_BUCKET = 'demo-agroconnect.appspot.com';
const CLOUD_NAME = 'test-cloud';

const firebaseConfig = {
  apiKey: 'emulator-api-key',
  authDomain: `${PROJECT_ID}.firebaseapp.com`,
  projectId: PROJECT_ID,
  appId: '1:000000000000:web:emulator',
  storageBucket: STORAGE_BUCKET,
};

type Client = { app: FirebaseApp; auth: Auth; firestore: Firestore };
type TestUser = { client: Client; uid: string; email: string; token: string };

let server: Server;
let baseUrl: string;
let admin: FirebaseAdminServices;
let ownsProductImageUrl: typeof import('../src/services/product').ownsProductImageUrl;
let farmer: TestUser;
let otherFarmer: TestUser;
let buyer: TestUser;
const clientApps: FirebaseApp[] = [];

function makeClient(name: string): Client {
  const app = initializeApp(firebaseConfig, name);
  clientApps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${AUTH_HOST}`, { disableWarnings: true });
  const firestore = getFirestore(app);
  connectFirestoreEmulator(firestore, FIRESTORE_HOST, FIRESTORE_PORT);
  return { app, auth, firestore };
}

async function registerUser(label: string, role: 'farmer' | 'buyer'): Promise<TestUser> {
  const client = makeClient(`${label}-${randomUUID()}`);
  const email = `${label}-${randomUUID()}@example.com`;
  const credential = await createUserWithEmailAndPassword(client.auth, email, 'phase5-password-123');
  await setDoc(doc(client.firestore, 'users', credential.user.uid), {
    uid: credential.user.uid,
    email,
    displayName: label,
    role,
    isVerified: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return {
    client,
    uid: credential.user.uid,
    email,
    token: await credential.user.getIdToken(),
  };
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

function ownedImageUrl(uid: string, productId: string): string {
  return `https://res.cloudinary.com/${CLOUD_NAME}/image/upload/v1/agroconnect/products/${uid}/${productId}/photo.jpg`;
}

function productPayload(overrides: Partial<ProductPayload> = {}): ProductPayload {
  const id = overrides.id ?? randomUUID();
  const images = overrides.images ?? [ownedImageUrl(farmer.uid, id)];
  return {
    id,
    name: { bn: 'চাল', en: 'Rice' },
    category: 'cereal',
    description: { bn: 'দেশি চাল', en: 'Local rice' },
    price: 120,
    unit: 'kg',
    stock: 20,
    lowStockThreshold: 5,
    minOrderQty: 1,
    harvestDate: '2026-11-01',
    harvestInfo: { district: 'Dhaka', variety: 'BR-11' },
    images,
    status: 'active',
    ...overrides,
  };
}

function hasCode(error: unknown, code: string): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code: unknown }).code === code
  );
}

function isPermissionDenied(error: unknown): boolean {
  return hasCode(error, 'permission-denied');
}

async function errorCode(response: Response): Promise<string> {
  return ((await response.json()) as { error: { code: string } }).error.code;
}

before(async () => {
  process.env.FIREBASE_PROJECT_ID = PROJECT_ID;
  process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_HOST;
  process.env.FIRESTORE_EMULATOR_HOST = `${FIRESTORE_HOST}:${FIRESTORE_PORT}`;
  process.env.CLOUDINARY_CLOUD_NAME = CLOUD_NAME;
  process.env.CLOUDINARY_API_KEY = 'test-key';
  process.env.CLOUDINARY_API_SECRET = 'test-secret';
  setCloudinaryService(createCloudinaryTestService({ deleted: [], failDelete: false, cloudName: CLOUD_NAME }));

  const { createApp } = await import('../src/app.js');
  const { getFirebaseAdmin } = await import('../src/config/firebase.js');
  const productService = await import('../src/services/product.js');
  ownsProductImageUrl = productService.ownsProductImageUrl;
  admin = getFirebaseAdmin();

  server = createApp().listen(0);
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  resetCloudinaryService();
  for (const app of clientApps.splice(0)) await deleteApp(app);
  if (admin) await deleteAdminApp(admin.app);
  if (server) {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

describe('Phase 05A product emulator verification', () => {
  it('rejects buyer access and validates product input with Zod', async () => {
    farmer = await registerUser('farmer-a', 'farmer');
    buyer = await registerUser('buyer-a', 'buyer');

    const forbidden = await fetchAs('/api/products', buyer.token);
    assert.equal(forbidden.status, 403);
    assert.equal(await errorCode(forbidden), 'FORBIDDEN');

    const badPrice = await fetchAs('/api/products', farmer.token, {
      method: 'POST',
      body: JSON.stringify(productPayload({ price: 0, images: [ownedImageUrl(farmer.uid, randomUUID())] })),
    });
    assert.equal(badPrice.status, 400);
    assert.equal(await errorCode(badPrice), 'VALIDATION_ERROR');

    const badStock = await fetchAs('/api/products', farmer.token, {
      method: 'POST',
      body: JSON.stringify(productPayload({ stock: -1, images: [ownedImageUrl(farmer.uid, randomUUID())] })),
    });
    assert.equal(badStock.status, 400);
    assert.equal(await errorCode(badStock), 'VALIDATION_ERROR');
  });

  it('creates products, enforces ownership and verifies Cloudinary image URLs', async () => {
    otherFarmer = await registerUser('farmer-b', 'farmer');
    const payload = productPayload();

    const created = await fetchAs('/api/products', farmer.token, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    assert.equal(created.status, 201, `${JSON.stringify(payload)} => ${await created.clone().text()}`);
    const product = (await created.json()) as { id: string; sellerId: string; status: string };
    assert.equal(product.id, payload.id);
    assert.equal(product.sellerId, farmer.uid);
    assert.equal(product.status, 'active');

    const foreignImage = await fetchAs('/api/products', farmer.token, {
      method: 'POST',
      body: JSON.stringify(
        productPayload({
          id: randomUUID(),
          images: [ownedImageUrl(otherFarmer.uid, randomUUID())],
        }),
      ),
    });
    assert.equal(foreignImage.status, 400);
    assert.equal(await errorCode(foreignImage), 'INVALID_IMAGE_URL');

    assert.equal(ownsProductImageUrl(ownedImageUrl(farmer.uid, payload.id), farmer.uid, payload.id), true);
    assert.equal(ownsProductImageUrl(ownedImageUrl(otherFarmer.uid, payload.id), farmer.uid, payload.id), false);
    assert.equal(ownsProductImageUrl('https://evil.example/image/upload/v1/agroconnect/products/x/y/z.jpg', farmer.uid, payload.id), false);
    assert.equal(ownsProductImageUrl(`https://res.cloudinary.com/other-cloud/image/upload/v1/agroconnect/products/${farmer.uid}/${payload.id}/photo.jpg`, farmer.uid, payload.id), false);

    const foreignEdit = await fetchAs(`/api/products/${product.id}`, otherFarmer.token, {
      method: 'PATCH',
      body: JSON.stringify({ price: 999 }),
    });
    assert.equal(foreignEdit.status, 404);
    assert.equal(await errorCode(foreignEdit), 'PRODUCT_NOT_FOUND');

    const foreignDelete = await fetchAs(`/api/products/${product.id}`, otherFarmer.token, {
      method: 'DELETE',
    });
    assert.equal(foreignDelete.status, 404);
  });

  it('lists own products with search, status filter and soft delete', async () => {
    const draftId = randomUUID();
    const draft = await fetchAs('/api/products', farmer.token, {
      method: 'POST',
      body: JSON.stringify(
        productPayload({
          id: draftId,
          name: { bn: 'গম', en: 'Wheat' },
          status: 'draft',
          images: [],
        }),
      ),
    });
    assert.equal(draft.status, 201);

    const search = await fetchAs('/api/products?search=wheat&status=draft&limit=5&offset=0', farmer.token);
    assert.equal(search.status, 200);
    const result = (await search.json()) as { items: { id: string }[]; total: number };
    assert.equal(result.total, 1);
    assert.equal(result.items[0]?.id, draftId);

    const stats = await fetchAs('/api/products/stats', farmer.token);
    assert.equal(stats.status, 200);
    const counts = (await stats.json()) as { total: number; draft: number; active: number };
    assert.ok(counts.total >= 2);
    assert.ok(counts.draft >= 1);
    assert.ok(counts.active >= 1);

    const removed = await fetchAs(`/api/products/${draftId}`, farmer.token, { method: 'DELETE' });
    assert.equal(removed.status, 204);
    const afterDelete = await fetchAs(`/api/products/${draftId}`, farmer.token);
    assert.equal(afterDelete.status, 404);
  });

  it('filters products by status including active and combined status+search', async () => {
    const activeId = randomUUID();
    const outOfStockId = randomUUID();
    const draftSearchId = randomUUID();

    const active = await fetchAs('/api/products', farmer.token, {
      method: 'POST',
      body: JSON.stringify(
        productPayload({
          id: activeId,
          name: { bn: 'আমান ধান', en: 'Aman Paddy' },
          status: 'active',
          stock: 12,
          images: [ownedImageUrl(farmer.uid, activeId)],
        }),
      ),
    });
    assert.equal(active.status, 201, await active.clone().text());

    const outOfStock = await fetchAs('/api/products', farmer.token, {
      method: 'POST',
      body: JSON.stringify(
        productPayload({
          id: outOfStockId,
          name: { bn: 'টমেটো', en: 'Tomato' },
          status: 'active',
          stock: 0,
          images: [ownedImageUrl(farmer.uid, outOfStockId)],
        }),
      ),
    });
    assert.equal(outOfStock.status, 201, await outOfStock.clone().text());

    const draft = await fetchAs('/api/products', farmer.token, {
      method: 'POST',
      body: JSON.stringify(
        productPayload({
          id: draftSearchId,
          name: { bn: 'আলু খসড়া', en: 'Draft Potato' },
          status: 'draft',
          images: [],
        }),
      ),
    });
    assert.equal(draft.status, 201, await draft.clone().text());

    const activeList = await fetchAs('/api/products?status=active&limit=50&offset=0', farmer.token);
    assert.equal(activeList.status, 200, await activeList.clone().text());
    const activeBody = (await activeList.json()) as { items: Array<{ id: string; status: string }> };
    assert.ok(activeBody.items.some((item) => item.id === activeId));
    assert.ok(activeBody.items.every((item) => item.status === 'active'));

    const draftList = await fetchAs('/api/products?status=draft&limit=50&offset=0', farmer.token);
    assert.equal(draftList.status, 200, await draftList.clone().text());
    const draftBody = (await draftList.json()) as { items: Array<{ id: string; status: string }> };
    assert.ok(draftBody.items.some((item) => item.id === draftSearchId));
    assert.ok(draftBody.items.every((item) => item.status === 'draft'));

    const outList = await fetchAs('/api/products?status=out_of_stock&limit=50&offset=0', farmer.token);
    assert.equal(outList.status, 200, await outList.clone().text());
    const outBody = (await outList.json()) as { items: Array<{ id: string; status: string }> };
    assert.ok(outBody.items.some((item) => item.id === outOfStockId));
    assert.ok(outBody.items.every((item) => item.status === 'out_of_stock'));

    const combined = await fetchAs('/api/products?status=active&search=aman&limit=20&offset=0', farmer.token);
    assert.equal(combined.status, 200, await combined.clone().text());
    const combinedBody = (await combined.json()) as { items: Array<{ id: string; status: string }>; total: number };
    assert.equal(combinedBody.total, 1);
    assert.equal(combinedBody.items[0]?.id, activeId);
    assert.equal(combinedBody.items[0]?.status, 'active');
  });

  it('loads farm overview stats and the active product list', async () => {
    const stats = await fetchAs('/api/products/stats', farmer.token);
    assert.equal(stats.status, 200, await stats.clone().text());
    const statsBody = (await stats.json()) as {
      total: number;
      draft: number;
      active: number;
      outOfStock: number;
      lowStock: number;
    };
    assert.ok(statsBody.total >= 1);
    assert.ok(statsBody.active >= 1);
    assert.equal(typeof statsBody.draft, 'number');
    assert.equal(typeof statsBody.outOfStock, 'number');
    assert.equal(typeof statsBody.lowStock, 'number');

    const active = await fetchAs('/api/products?status=active&limit=50&offset=0', farmer.token);
    assert.equal(active.status, 200, await active.clone().text());
    const activeBody = (await active.json()) as {
      items: Array<{ status: string }>;
      total: number;
    };
    assert.ok(activeBody.total >= 1);
    assert.ok(activeBody.items.every((item) => item.status === 'active'));
  });

  it('applies Firestore product rules: signed-in active reads, backend-only writes', async () => {
    const activeId = randomUUID();
    const created = await fetchAs('/api/products', farmer.token, {
      method: 'POST',
      body: JSON.stringify(
        productPayload({ id: activeId, images: [ownedImageUrl(farmer.uid, activeId)] }),
      ),
    });
    assert.equal(created.status, 201);

    const activeRead = await getDoc(doc(buyer.client.firestore, 'products', activeId));
    assert.equal(activeRead.exists(), true);

    const draftId = randomUUID();
    const draft = await fetchAs('/api/products', farmer.token, {
      method: 'POST',
      body: JSON.stringify(productPayload({ id: draftId, status: 'draft', images: [] })),
    });
    assert.equal(draft.status, 201);
    await assert.rejects(getDoc(doc(buyer.client.firestore, 'products', draftId)), isPermissionDenied);
    assert.equal((await getDoc(doc(farmer.client.firestore, 'products', draftId))).exists(), true);

    await assert.rejects(
      setDoc(doc(farmer.client.firestore, 'products', randomUUID()), { status: 'active' }),
      isPermissionDenied,
    );
    await assert.rejects(
      setDoc(doc(farmer.client.firestore, 'products', activeId), { price: 1 }, { merge: true }),
      isPermissionDenied,
    );

    const anonymous = makeClient(`anonymous-${randomUUID()}`);
    await assert.rejects(getDoc(doc(anonymous.firestore, 'products', activeId)), isPermissionDenied);
  });
});
