/**
 * DEV-ONLY seed for buyer walkthrough QA. It refuses to run outside the local
 * Firebase emulators or in production. It creates emulator data only.
 */
import { randomUUID } from 'node:crypto';

import { FieldValue } from 'firebase-admin/firestore';

function requireEmulatorEnv(): void {
  if (!process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error('seed:dev-demo requires FIRESTORE_EMULATOR_HOST to be set.');
  }
  if (!process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    throw new Error('seed:dev-demo requires FIREBASE_AUTH_EMULATOR_HOST to be set.');
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('seed:dev-demo refuses to run with NODE_ENV=production.');
  }
}

function arg(name: string, fallback: string): string {
  const marker = `--${name}`;
  const index = process.argv.indexOf(marker);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

async function main(): Promise<void> {
  requireEmulatorEnv();

  const { getFirebaseAdmin } = await import('../config/firebase.js');
  const { createEmergencyListing } = await import('../services/emergencyListing.js');
  const { createGroupPurchase, joinGroupPurchase } = await import('../services/groupPurchase.js');
  const { notifyUser } = await import('../services/notifications.js');

  const buyerEmail = arg('buyer-email', process.env.SEED_BUYER_EMAIL ?? 'demo.buyer@agroconnect.test');
  const farmerEmail = arg('farmer-email', process.env.SEED_FARMER_EMAIL ?? 'demo.farmer@agroconnect.test');
  const password = arg('password', process.env.SEED_DEMO_PASSWORD ?? 'SeedDemo123!');

  const { auth, firestore } = getFirebaseAdmin();

  async function ensureUser(
    email: string,
    role: 'buyer' | 'farmer',
    displayName: string,
  ): Promise<string> {
    const existing = await auth.getUserByEmail(email).catch(() => undefined);
    const user =
      existing ?? (await auth.createUser({ email, password, displayName }));
    await auth.setCustomUserClaims(user.uid, { role });
    const ts = FieldValue.serverTimestamp();
    await firestore.collection('users').doc(user.uid).set(
      {
        uid: user.uid,
        email: user.email ?? email,
        displayName,
        role,
        isVerified: false,
        preferredLanguage: 'bn',
        district: 'Dhaka',
        createdAt: ts,
        updatedAt: ts,
      },
      { merge: true },
    );
    return user.uid;
  }

  const buyerId = await ensureUser(buyerEmail, 'buyer', '[DEMO] Buyer');
  const farmerId = await ensureUser(farmerEmail, 'farmer', '[DEMO] Farmer');

  const nowIso = new Date().toISOString();
  const baseProduct = {
    sellerId: farmerId,
    category: 'vegetables',
    harvestDate: '2026-11-01',
    harvestInfo: { district: 'Dhaka', variety: '[DEMO] Local' },
    images: [],
    lowStockThreshold: 5,
    minOrderQty: 1,
    ratingSummary: { average: 0, count: 0 },
    deleted: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  async function seedProduct(input: {
    id: string;
    name: { bn: string; en: string };
    description: { bn: string; en: string };
    price: number;
    unit: 'kg' | 'gram' | 'mon' | 'ton';
    stock: number;
  }): Promise<string> {
    await firestore.collection('products').doc(input.id).set({
      id: input.id,
      ...baseProduct,
      name: input.name,
      description: input.description,
      price: input.price,
      unit: input.unit,
      stock: input.stock,
      status: 'active',
    });
    return input.id;
  }

  const tomatoId = randomUUID();
  const potatoId = randomUUID();
  const riceId = randomUUID();

  await seedProduct({
    id: tomatoId,
    name: { bn: '[DEMO] টমেটো', en: '[DEMO] Tomato' },
    description: { bn: '[DEMO] তাজা টমেটো।', en: '[DEMO] Fresh tomatoes.' },
    price: 80,
    unit: 'kg',
    stock: 120,
  });
  await seedProduct({
    id: potatoId,
    name: { bn: '[DEMO] আলু', en: '[DEMO] Potato' },
    description: { bn: '[DEMO] নতুন আলু।', en: '[DEMO] Fresh potatoes.' },
    price: 45,
    unit: 'kg',
    stock: 200,
  });
  await seedProduct({
    id: riceId,
    name: { bn: '[DEMO] চাল', en: '[DEMO] Rice' },
    description: { bn: '[DEMO] গ্রুপ কেনার জন্য চাল।', en: '[DEMO] Rice for group buying.' },
    price: 70,
    unit: 'kg',
    stock: 500,
  });

  const emergency = await createEmergencyListing(farmerId, {
    productId: tomatoId,
    discountPercent: 15,
    availableQty: 30,
    expiresInHours: 24,
  });

  const group = await createGroupPurchase(farmerId, {
    productId: riceId,
    targetQuantity: 20,
    quantityPerParticipant: 10,
    discountPercent: 10,
    maxParticipants: 5,
    deadlineInDays: 3,
  });
  await joinGroupPurchase(group.id, buyerId, { quantity: 10 });

  await firestore.collection('carts').doc(buyerId).set({
    ownerId: buyerId,
    items: [
      {
        productId: potatoId,
        sellerId: farmerId,
        name: { bn: '[DEMO] আলু', en: '[DEMO] Potato' },
        unit: 'kg',
        quantity: 5,
        minOrderQty: 1,
        stock: 200,
        price: 45,
        addedAt: nowIso,
      },
    ],
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  await firestore.collection('wishlists').doc(buyerId).set({
    ownerId: buyerId,
    productIds: [tomatoId, riceId],
    createdAt: nowIso,
    updatedAt: nowIso,
  });

  await notifyUser(
    buyerId,
    'emergency_listing_created',
    { listingId: emergency.id, productId: tomatoId },
    { productId: tomatoId, url: `/buyer/product/${tomatoId}` },
  ).catch(() => undefined);

  console.log('seed:dev-demo complete (emulator only):');
  console.log(`  buyer:     ${buyerEmail} / ${password}`);
  console.log(`  farmer:    ${farmerEmail} / ${password}`);
  console.log(`  tomatoId:  ${tomatoId}`);
  console.log(`  potatoId:  ${potatoId}`);
  console.log(`  riceId:    ${riceId}`);
  console.log(`  emergency: ${emergency.id}`);
  console.log(`  groupId:   ${group.id}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
