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
  getFirestore,
  setDoc,
  type Firestore,
} from 'firebase/firestore';

import type { FirebaseAdminServices } from '../src/config/firebase';
import type { ProductPayload } from '../../src/features/farmer/schemas';
import type { PushProvider } from '../src/types/notification';

const PROJECT_ID = 'demo-agroconnect';
const AUTH_HOST = '127.0.0.1:9099';
const FIRESTORE_HOST = '127.0.0.1';
const FIRESTORE_PORT = 8080;
const firebaseConfig = {
  apiKey: 'emulator-api-key',
  authDomain: `${PROJECT_ID}.firebaseapp.com`,
  projectId: PROJECT_ID,
  appId: '1:000000000000:web:emulator-buyer-farmer-chat',
};

type Role = 'farmer' | 'buyer';
type TestUser = { app: FirebaseApp; auth: Auth; firestore: Firestore; uid: string; token: string };
type ChatSummary = {
  id: string;
  type: string;
  participants: string[];
  participantInfo: Record<string, { displayName: string; role: string }>;
  unreadCounts: Record<string, number>;
};
type NotificationSummary = {
  id: string;
  type: string;
  params: Record<string, unknown>;
  target: { chatId?: string; url: string };
  readAt: string | null;
};

let server: NetServer;
let baseUrl: string;
let admin: FirebaseAdminServices;
const clientApps: FirebaseApp[] = [];

const pushProvider: PushProvider = {
  async send() {},
};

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
    'buyer-farmer-chat-password-123',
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

function fetchAs(path: string, token: string, init?: RequestInit): Promise<Response> {
  return fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${token}`,
      ...init?.headers,
    },
  });
}

async function createProduct(farmer: TestUser): Promise<{ id: string }> {
  const payload: ProductPayload = {
    name: { bn: 'আলু', en: 'Potato' },
    category: 'vegetables',
    description: { bn: 'তাজা', en: 'Fresh' },
    price: 120,
    unit: 'kg',
    stock: 20,
    lowStockThreshold: 5,
    minOrderQty: 1,
    harvestDate: '2026-12-01',
    harvestInfo: { district: 'Dhaka', variety: 'Local' },
    images: [],
    status: 'active',
  };
  const response = await fetchAs('/api/products', farmer.token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  assert.equal(response.status, 201, await response.clone().text());
  return response.json() as Promise<{ id: string }>;
}

async function placeOrder(buyer: TestUser, productId: string): Promise<{ id: string; sellerIds: string[] }> {
  const add = await fetchAs('/api/cart/items', buyer.token, {
    method: 'POST',
    body: JSON.stringify({ productId, quantity: 2 }),
  });
  assert.equal(add.status, 201, await add.clone().text());

  const checkout = await fetchAs('/api/orders', buyer.token, {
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
  assert.equal(checkout.status, 201, await checkout.clone().text());
  const result = await checkout.json() as { orders: Array<{ id: string; sellerIds: string[] }> };
  const order = result.orders[0];
  assert.ok(order);
  return order;
}

async function chatList(user: TestUser): Promise<ChatSummary[]> {
  const response = await fetchAs('/api/chat/conversations', user.token);
  assert.equal(response.status, 200);
  return ((await response.json()) as { items: ChatSummary[] }).items;
}

async function sendMessage(user: TestUser, chatId: string, text: string): Promise<void> {
  const response = await fetchAs(`/api/chat/conversations/${chatId}/messages`, user.token, {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
  assert.equal(response.status, 201, await response.clone().text());
}

before(async () => {
  process.env.FIREBASE_PROJECT_ID = PROJECT_ID;
  process.env.FIREBASE_AUTH_EMULATOR_HOST = AUTH_HOST;
  process.env.FIRESTORE_EMULATOR_HOST = `${FIRESTORE_HOST}:${FIRESTORE_PORT}`;

  const { createApp } = await import('../src/app.js');
  const { getFirebaseAdmin } = await import('../src/config/firebase.js');
  admin = getFirebaseAdmin();
  server = createApp({ pushProvider }).listen(0);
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

describe('Buyer farmer chat visibility emulator verification', () => {
  it('shows, opens, marks read and replies to a farmer message from an order', async () => {
    const farmer = await registerUser('bfc-farmer', 'farmer');
    const buyer = await registerUser('bfc-buyer', 'buyer');
    const product = await createProduct(farmer);
    const order = await placeOrder(buyer, product.id);
    assert.deepEqual(order.sellerIds, [farmer.uid]);

    const detailResponse = await fetchAs(`/api/orders/${order.id}`, buyer.token);
    assert.equal(detailResponse.status, 200);
    const detail = await detailResponse.json() as { sellerIds: string[] };
    assert.equal(detail.sellerIds[0], farmer.uid);

    const createResponse = await fetchAs('/api/chat/conversations', buyer.token, {
      method: 'POST',
      body: JSON.stringify({ type: 'buyer_farmer', farmerId: detail.sellerIds[0] }),
    });
    assert.equal(createResponse.status, 201, await createResponse.clone().text());
    const chat = await createResponse.json() as ChatSummary;
    const chatId = `bf_${buyer.uid}_${farmer.uid}`;
    assert.equal(chat.id, chatId);
    assert.deepEqual(chat.participants, [buyer.uid, farmer.uid]);
    assert.equal(chat.participantInfo[buyer.uid]?.role, 'buyer');
    assert.equal(chat.participantInfo[farmer.uid]?.role, 'farmer');

    const farmerMessage = 'Your harvest is ready for pickup';
    await sendMessage(farmer, chatId, farmerMessage);

    const buyerChats = await chatList(buyer);
    const buyerChat = buyerChats.find((entry) => entry.id === chatId);
    assert.ok(buyerChat);
    assert.equal(buyerChat.unreadCounts[buyer.uid], 1);
    assert.equal(buyerChat.unreadCounts[farmer.uid] ?? 0, 0);

    const notificationResponse = await fetchAs('/api/notifications?limit=20', buyer.token);
    assert.equal(notificationResponse.status, 200);
    const notifications = (await notificationResponse.json() as { items: NotificationSummary[] }).items;
    const messageNotification = notifications.find(
      (entry) => entry.type === 'chat_message' && entry.target.chatId === chatId,
    );
    assert.ok(messageNotification);
    assert.equal(messageNotification.target.url, `/chat/${chatId}`);
    assert.equal(messageNotification.params.chatId, chatId);
    assert.equal(messageNotification.readAt, null);
    assert.ok(!JSON.stringify(messageNotification).includes(farmerMessage));

    const unreadBefore = await fetchAs('/api/notifications/unread-count', buyer.token);
    assert.equal(unreadBefore.status, 200);
    const unreadBeforeBody = await unreadBefore.json() as { count: number };
    assert.ok(unreadBeforeBody.count >= 1);

    const readResponse = await fetchAs(`/api/chat/conversations/${chatId}/read`, buyer.token, {
      method: 'POST',
    });
    assert.equal(readResponse.status, 204);
    const buyerChatsAfterRead = await chatList(buyer);
    assert.equal(
      buyerChatsAfterRead.find((entry) => entry.id === chatId)?.unreadCounts[buyer.uid] ?? -1,
      0,
    );

    const markNotification = await fetchAs(
      `/api/notifications/${messageNotification.id}/read`,
      buyer.token,
      { method: 'POST' },
    );
    assert.equal(markNotification.status, 204);
    const unreadAfter = await fetchAs('/api/notifications/unread-count', buyer.token);
    assert.deepEqual(await unreadAfter.json(), { count: 0 });

    const reply = 'Thank you, I will collect it today';
    await sendMessage(buyer, chatId, reply);
    const messagesResponse = await fetchAs(`/api/chat/conversations/${chatId}/messages`, buyer.token);
    assert.equal(messagesResponse.status, 200);
    const messages = (await messagesResponse.json() as { items: Array<{ senderId: string; text: string }> }).items;
    assert.deepEqual(messages.map((entry) => entry.senderId), [farmer.uid, buyer.uid]);
    assert.deepEqual(messages.map((entry) => entry.text), [farmerMessage, reply]);

    const farmerChats = await chatList(farmer);
    assert.equal(farmerChats.find((entry) => entry.id === chatId)?.unreadCounts[farmer.uid], 1);
  });
});
