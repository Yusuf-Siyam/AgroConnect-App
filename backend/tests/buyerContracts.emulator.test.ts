import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Server as NetServer } from 'node:net';
import { after, before, describe, it } from 'node:test';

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

const PROJECT_ID = 'demo-agroconnect';
const AUTH_HOST = '127.0.0.1:9099';
const FIRESTORE_HOST = '127.0.0.1';
const FIRESTORE_PORT = 8080;
const firebaseConfig = {
  apiKey: 'emulator-api-key',
  authDomain: `${PROJECT_ID}.firebaseapp.com`,
  projectId: PROJECT_ID,
  appId: '1:000000000000:web:emulator-buyer-contracts',
};

type Role = 'farmer' | 'buyer' | 'transporter';
type TestUser = { app: FirebaseApp; auth: Auth; firestore: Firestore; uid: string; token: string };

let server: NetServer;
let baseUrl: string;
let admin: FirebaseAdminServices;
let farmer: TestUser;
let buyer: TestUser;
let otherBuyer: TestUser;
let transporter: TestUser;
const clientApps: FirebaseApp[] = [];

async function registerUser(label: string, role: Role): Promise<TestUser> {
  const app = initializeApp(firebaseConfig, `${label}-${randomUUID()}`);
  clientApps.push(app);
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${AUTH_HOST}`, { disableWarnings: true });
  const firestore = getFirestore(app);
  connectFirestoreEmulator(firestore, FIRESTORE_HOST, FIRESTORE_PORT);
  const credential = await createUserWithEmailAndPassword(
    auth,
    `${label}-${randomUUID()}@example.com`,
    'buyer-contracts-password-123',
  );
  const uid = credential.user.uid;
  const ts = new Date().toISOString();
  await setDoc(doc(firestore, 'users', uid), {
    uid,
    email: credential.user.email,
    displayName: label,
    district: 'Dhaka',
    role,
    createdAt: ts,
    updatedAt: ts,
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

async function expectPermissionDenied(operation: () => Promise<unknown>): Promise<void> {
  await assert.rejects(
    operation,
    (error: unknown) => (error as { code?: unknown }).code === 'permission-denied',
  );
}

async function createProduct(user: TestUser, overrides: Partial<ProductPayload> = {}) {
  const payload: ProductPayload = {
    name: { bn: 'আলু', en: 'Potato' },
    category: 'vegetables',
    description: { bn: 'তাজা', en: 'Fresh' },
    price: 100,
    unit: 'kg',
    stock: 50,
    lowStockThreshold: 5,
    minOrderQty: 1,
    harvestDate: '2026-11-01',
    harvestInfo: { district: 'Dhaka', variety: 'Local' },
    images: [],
    status: 'active',
    ...overrides,
  };
  const res = await fetchAs('/api/products', user.token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  assert.equal(res.status, 201, await res.clone().text());
  return res.json() as Promise<{ id: string }>;
}

async function createEmergency(productId: string, availableQty: number, discountPercent = 20) {
  const res = await fetchAs('/api/emergency-listings', farmer.token, {
    method: 'POST',
    body: JSON.stringify({ productId, discountPercent, availableQty, expiresInHours: 24 }),
  });
  assert.equal(res.status, 201, await res.clone().text());
  return res.json() as Promise<{ id: string }>;
}

async function placeOrder(user: TestUser, productId: string, quantity: number) {
  const add = await fetchAs('/api/cart/items', user.token, {
    method: 'POST',
    body: JSON.stringify({ productId, quantity }),
  });
  assert.equal(add.status, 201, await add.clone().text());
  const res = await fetchAs('/api/orders', user.token, {
    method: 'POST',
    body: JSON.stringify({
      checkoutId: randomUUID(),
      deliveryAddress: {
        addressLine: '12 Farm Road, Mirpur',
        district: 'Dhaka',
        phoneNumber: '+8801700000000',
      },
    }),
  });
  assert.equal(res.status, 201, await res.clone().text());
  return res.json() as Promise<{
    orders: Array<{ id: string; items: Array<{ productId: string; unitPrice: number; priceSource: string }> }>;
  }>;
}

async function createJoinedGroup(): Promise<{ id: string }> {
  const product = await createProduct(farmer, { price: 100, stock: 20 });
  const groupRes = await fetchAs('/api/group-purchases', farmer.token, {
    method: 'POST',
    body: JSON.stringify({
      productId: product.id,
      targetQuantity: 10,
      quantityPerParticipant: 5,
      discountPercent: 10,
      maxParticipants: 3,
      deadlineInDays: 2,
    }),
  });
  assert.equal(groupRes.status, 201, await groupRes.clone().text());
  const group = await groupRes.json() as { id: string };
  const join = await fetchAs(`/api/group-purchases/${group.id}/join`, buyer.token, {
    method: 'POST',
    body: JSON.stringify({ quantity: 5 }),
  });
  assert.equal(join.status, 201, await join.clone().text());
  return group;
}

before(async () => {
  process.env.FIREBASE_PROJECT_ID = PROJECT_ID;
  process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_HOST;
  process.env.FIRESTORE_EMULATOR_HOST = `${FIRESTORE_HOST}:${FIRESTORE_PORT}`;
  const { createApp } = await import('../src/app.js');
  const { getFirebaseAdmin } = await import('../src/config/firebase.js');
  admin = getFirebaseAdmin();
  server = createApp().listen(0);
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  farmer = await registerUser('bc-farmer', 'farmer');
  buyer = await registerUser('bc-buyer', 'buyer');
  otherBuyer = await registerUser('bc-other-buyer', 'buyer');
  transporter = await registerUser('bc-transporter', 'transporter');
});

after(async () => {
  for (const app of clientApps.splice(0)) await deleteApp(app);
  if (admin) await deleteAdminApp(admin.app);
  if (server) await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

describe('Buyer contract emulator verification', () => {
  it('returns the stored cancellation reason in order detail', async () => {
    const product = await createProduct(farmer, { price: 120 });
    const checkout = await placeOrder(buyer, product.id, 2);
    const accept = await fetchAs(`/api/orders/${checkout.orders[0].id}/accept`, farmer.token, {
      method: 'POST',
    });
    assert.equal(accept.status, 200, await accept.clone().text());

    const cancel = await fetchAs(`/api/orders/${checkout.orders[0].id}/cancel`, buyer.token, {
      method: 'POST',
      body: JSON.stringify({ reason: 'Changed my mind' }),
    });
    assert.equal(cancel.status, 200, await cancel.clone().text());

    const detail = await fetchAs(`/api/orders/${checkout.orders[0].id}`, buyer.token);
    assert.equal(detail.status, 200);
    const order = await detail.json() as { cancellationReason?: string };
    assert.equal(order.cancellationReason, 'Changed my mind');
  });

  it('uses the base price in cart and checkout when the quantity exceeds deal stock', async () => {
    const product = await createProduct(farmer, { price: 200, stock: 20 });
    const listing = await createEmergency(product.id, 2, 25);

    const add = await fetchAs('/api/cart/items', buyer.token, {
      method: 'POST',
      body: JSON.stringify({ productId: product.id, quantity: 3 }),
    });
    assert.equal(add.status, 201, await add.clone().text());
    const cart = await add.json() as {
      items: Array<{ unitPrice: number; priceSource: string; emergencyListingId?: string }>;
    };
    const cartItem = cart.items.find((item) => item.productId === product.id);
    assert.equal(cartItem?.unitPrice, 200);
    assert.equal(cartItem?.priceSource, 'base');

    const orderRes = await fetchAs('/api/orders', buyer.token, {
      method: 'POST',
      body: JSON.stringify({
        checkoutId: randomUUID(),
        deliveryAddress: {
          addressLine: '12 Farm Road, Mirpur',
          district: 'Dhaka',
          phoneNumber: '+8801700000000',
        },
      }),
    });
    assert.equal(orderRes.status, 201, await orderRes.clone().text());
    const checkout = await orderRes.json() as {
      orders: Array<{ items: Array<{ productId: string; unitPrice: number; priceSource: string }> }>;
    };
    const orderItem = checkout.orders.flatMap((order) => order.items).find((item) => item.productId === product.id);
    assert.equal(orderItem?.unitPrice, 200);
    assert.equal(orderItem?.priceSource, 'base');
    assert.ok(listing.id);
  });

  it('shows the effective emergency price in the wishlist', async () => {
    const product = await createProduct(farmer, { price: 200 });
    const listing = await createEmergency(product.id, 10, 25);
    const add = await fetchAs('/api/wishlist/items', buyer.token, {
      method: 'POST',
      body: JSON.stringify({ productId: product.id }),
    });
    assert.equal(add.status, 201, await add.clone().text());

    const res = await fetchAs('/api/wishlist', buyer.token);
    assert.equal(res.status, 200);
    const wishlist = await res.json() as {
      items: Array<{ id: string; price: number; emergency?: { id: string; discountedPrice: number } }>;
    };
    const item = wishlist.items.find((entry) => entry.id === product.id);
    assert.equal(item?.price, 150);
    assert.equal(item?.emergency?.id, listing.id);
    assert.equal(item?.emergency?.discountedPrice, 150);
  });

  it('restores emergency sold quantity when an accepted order is cancelled', async () => {
    const product = await createProduct(farmer, { price: 100 });
    const listing = await createEmergency(product.id, 5, 20);
    const checkout = await placeOrder(buyer, product.id, 2);

    const accept = await fetchAs(`/api/orders/${checkout.orders[0].id}/accept`, farmer.token, {
      method: 'POST',
    });
    assert.equal(accept.status, 200, await accept.clone().text());
    const afterAccept = await admin.firestore.collection('emergencyListings').doc(listing.id).get();
    assert.equal(afterAccept.get('soldQty'), 2);

    const cancel = await fetchAs(`/api/orders/${checkout.orders[0].id}/cancel`, buyer.token, {
      method: 'POST',
      body: JSON.stringify({ reason: 'No longer needed' }),
    });
    assert.equal(cancel.status, 200, await cancel.clone().text());
    const afterCancel = await admin.firestore.collection('emergencyListings').doc(listing.id).get();
    assert.equal(afterCancel.get('soldQty'), 0);
    assert.equal(afterCancel.get('status'), 'active');
  });

  it('includes the joined participant in the group join response', async () => {
    const product = await createProduct(farmer, { price: 100, stock: 20 });
    const groupRes = await fetchAs('/api/group-purchases', farmer.token, {
      method: 'POST',
      body: JSON.stringify({
        productId: product.id,
        targetQuantity: 10,
        quantityPerParticipant: 5,
        discountPercent: 10,
        maxParticipants: 3,
        deadlineInDays: 2,
      }),
    });
    assert.equal(groupRes.status, 201, await groupRes.clone().text());
    const group = await groupRes.json() as { id: string };

    const join = await fetchAs(`/api/group-purchases/${group.id}/join`, buyer.token, {
      method: 'POST',
      body: JSON.stringify({ quantity: 5 }),
    });
    assert.equal(join.status, 201, await join.clone().text());
    const joined = await join.json() as {
      group: { myParticipant?: { buyerId: string; quantity: number; status: string } };
    };
    assert.equal(joined.group.myParticipant?.buyerId, buyer.uid);
    assert.equal(joined.group.myParticipant?.quantity, 5);
    assert.equal(joined.group.myParticipant?.status, 'joined');
  });

  it('denies raw transporter reads while the profile endpoint returns the allow-list', async () => {
    const create = await fetchAs('/api/delivery/transporter-profile', transporter.token, {
      method: 'POST',
      body: JSON.stringify({
        name: 'Test Driver',
        phone: '+8801700000001',
        district: 'Dhaka',
        vehicleType: 'van',
        plateNumber: 'DH-11-1122',
        capacityKg: 500,
      }),
    });
    assert.equal(create.status, 201, await create.clone().text());
    const created = await create.json() as { transporterId: string };

    await expectPermissionDenied(() => getDoc(doc(buyer.firestore, 'transporters', transporter.uid)));

    const res = await fetchAs('/api/delivery/transporter-profile', transporter.token);
    assert.equal(res.status, 200, await res.clone().text());
    const profile = await res.json() as {
      transporterId: string;
      phone: string;
      plateNumber: string;
    };
    assert.equal(created.transporterId, transporter.uid);
    assert.equal(profile.transporterId, transporter.uid);
    assert.equal(profile.phone, '+8801700000001');
    assert.equal(profile.plateNumber, 'DH-11-1122');
  });

  it('denies raw review reads while the review list returns public fields', async () => {
    const product = await createProduct(farmer, { price: 100 });
    const reviewId = `${buyer.uid}_${product.id}`;
    const now = new Date().toISOString();
    await admin.firestore.collection('reviews').doc(reviewId).set({
      id: reviewId,
      productId: product.id,
      buyerId: buyer.uid,
      sellerId: farmer.uid,
      rating: 5,
      text: 'Fresh produce',
      internalNote: 'must not leak',
      createdAt: now,
      updatedAt: now,
    });

    await expectPermissionDenied(() => getDoc(doc(otherBuyer.firestore, 'reviews', reviewId)));

    const res = await fetchAs(`/api/reviews?productId=${product.id}`, buyer.token);
    assert.equal(res.status, 200, await res.clone().text());
    const body = await res.json() as {
      items: Array<Record<string, unknown> & { id: string; buyerId: string; rating: number }>;
    };
    const item = body.items.find((entry) => entry.id === reviewId);
    assert.equal(item?.buyerId, buyer.uid);
    assert.equal(item?.rating, 5);
    assert.equal('internalNote' in (item ?? {}), false);
  });

  it('denies raw emergency listing reads while public deals return the projection', async () => {
    const product = await createProduct(farmer, { price: 100, stock: 20 });
    const listing = await createEmergency(product.id, 10, 25);

    await expectPermissionDenied(() => getDoc(doc(buyer.firestore, 'emergencyListings', listing.id)));

    const res = await fetchAs('/api/emergency-listings/public', buyer.token);
    assert.equal(res.status, 200, await res.clone().text());
    const body = await res.json() as {
      items: Array<{ id: string; discountedPrice: number }>;
    };
    const item = body.items.find((entry) => entry.id === listing.id);
    assert.equal(item?.discountedPrice, 75);
  });

  it('denies raw group reads while the group endpoint returns the allow-list', async () => {
    const group = await createJoinedGroup();

    await expectPermissionDenied(() => getDoc(doc(buyer.firestore, 'groupPurchases', group.id)));

    const res = await fetchAs(`/api/group-purchases/${group.id}`, buyer.token);
    assert.equal(res.status, 200, await res.clone().text());
    const detail = await res.json() as { id: string; status: string };
    assert.equal(detail.id, group.id);
    assert.equal(detail.status, 'open');
  });

  it('denies the group farmer direct participant reads', async () => {
    const group = await createJoinedGroup();
    await expectPermissionDenied(() =>
      getDoc(doc(farmer.firestore, 'groupPurchases', group.id, 'participants', buyer.uid)),
    );
  });

  it('denies the participant buyer direct participant reads', async () => {
    const group = await createJoinedGroup();
    await expectPermissionDenied(() =>
      getDoc(doc(buyer.firestore, 'groupPurchases', group.id, 'participants', buyer.uid)),
    );
  });

  it('denies an unrelated buyer direct participant reads', async () => {
    const group = await createJoinedGroup();
    await expectPermissionDenied(() =>
      getDoc(doc(otherBuyer.firestore, 'groupPurchases', group.id, 'participants', buyer.uid)),
    );
  });
});
