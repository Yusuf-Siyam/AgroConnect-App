/**
 * DEV-ONLY seed for farmer product QA. It always refuses production, refuses a
 * non-emulator Firestore unless --allow-non-emulator is passed, and writes only
 * the eight deterministic [DEMO] products for one existing farmer.
 */
import path from 'node:path';

import { CATEGORY_IDS } from '../constants/categories';
import type { CreateProductInput } from '../validators/product';

export const DEMO_PRODUCT_PREFIX = '[DEMO]';
export const DEMO_PRODUCT_COUNT = 8;

type DemoProductInput = Omit<CreateProductInput, 'id'>;

export type DemoProductDefinition = {
  docId: string;
  input: DemoProductInput;
};

export type SeedOptions = {
  uid?: string;
  email?: string;
  cleanup: boolean;
  allowNonEmulator: boolean;
};

export type SeedSafetyInput = {
  nodeEnv?: string;
  firestoreEmulatorHost?: string;
  allowNonEmulator: boolean;
};

type DemoProductSpec = {
  name: { bn: string; en: string };
  description: { bn: string; en: string };
  category: (typeof CATEGORY_IDS)[number];
  price: number;
  unit: DemoProductInput['unit'];
  stock: number;
  lowStockThreshold: number;
  minOrderQty: number;
  harvestDate: string;
  district: string;
  variety: string;
  status: DemoProductInput['status'];
};

/**
 * Realistic Bangladesh agro products. Six are active, one is a draft, and one
 * is out of stock with zero stock. Names and descriptions stay within the
 * strict backend Zod limits and use only valid category ids and units.
 */
const DEMO_PRODUCT_SPECS: readonly DemoProductSpec[] = [
  {
    name: { bn: '[DEMO] মিনিকেট চাল', en: '[DEMO] Miniket Rice' },
    description: {
      bn: '[DEMO] নওগাঁর মিনিকেট চাল, পরিষ্কার ও সুগন্ধি।',
      en: '[DEMO] Clean, aromatic Miniket rice from Naogaon.',
    },
    category: 'rice',
    price: 78,
    unit: 'kg',
    stock: 500,
    lowStockThreshold: 50,
    minOrderQty: 1,
    harvestDate: '2026-11-15',
    district: 'Naogaon',
    variety: 'Miniket',
    status: 'active',
  },
  {
    name: { bn: '[DEMO] মসুর ডাল', en: '[DEMO] Mosur Dal' },
    description: {
      bn: '[DEMO] পাবনার দেশি মসুর ডাল, ছোট দানা।',
      en: '[DEMO] Small-grain local mosur dal from Pabna.',
    },
    category: 'pulse',
    price: 135,
    unit: 'kg',
    stock: 200,
    lowStockThreshold: 20,
    minOrderQty: 1,
    harvestDate: '2026-11-10',
    district: 'Pabna',
    variety: 'BARI Masur-4',
    status: 'active',
  },
  {
    name: { bn: '[DEMO] ডায়মন্ড আলু', en: '[DEMO] Diamond Potato' },
    description: {
      bn: '[DEMO] মুন্সিগঞ্জের ডায়মন্ড আলু, মণ হিসেবে বিক্রি।',
      en: '[DEMO] Diamond potato from Munshiganj, sold by the maund.',
    },
    category: 'tuber',
    price: 1200,
    unit: 'mon',
    stock: 60,
    lowStockThreshold: 10,
    minOrderQty: 1,
    harvestDate: '2026-11-20',
    district: 'Munshiganj',
    variety: 'Diamond',
    status: 'active',
  },
  {
    name: { bn: '[DEMO] তাজা টমেটো', en: '[DEMO] Fresh Tomato' },
    description: {
      bn: '[DEMO] যশোরের তাজা রতন টমেটো।',
      en: '[DEMO] Fresh Ratan tomatoes from Jashore.',
    },
    category: 'vegetable',
    price: 45,
    unit: 'kg',
    stock: 150,
    lowStockThreshold: 20,
    minOrderQty: 2,
    harvestDate: '2026-12-01',
    district: 'Jashore',
    variety: 'Ratan',
    status: 'active',
  },
  {
    name: { bn: '[DEMO] হিমসাগর আম', en: '[DEMO] Himsagar Mango' },
    description: {
      bn: '[DEMO] চাঁপাইনবাবগঞ্জের হিমসাগর আম।',
      en: '[DEMO] Himsagar mangoes from Chapainawabganj.',
    },
    category: 'fruit',
    price: 120,
    unit: 'kg',
    stock: 90,
    lowStockThreshold: 10,
    minOrderQty: 1,
    harvestDate: '2026-06-20',
    district: 'Chapainawabganj',
    variety: 'Himsagar',
    status: 'active',
  },
  {
    name: { bn: '[DEMO] সরিষা বীজ', en: '[DEMO] Mustard Seeds' },
    description: {
      bn: '[DEMO] বগুড়ার সরিষা বীজ, তেল তৈরির জন্য।',
      en: '[DEMO] Mustard seeds from Bogura for oil pressing.',
    },
    category: 'oilseed',
    price: 95,
    unit: 'kg',
    stock: 300,
    lowStockThreshold: 30,
    minOrderQty: 1,
    harvestDate: '2026-11-25',
    district: 'Bogura',
    variety: 'BARI Sarisha-14',
    status: 'active',
  },
  {
    name: { bn: '[DEMO] সুগন্ধি চিনিগুঁড়া চাল', en: '[DEMO] Aromatic Chinigura Rice' },
    description: {
      bn: '[DEMO] দিনাজপুরের সুগন্ধি চিনিগুঁড়া চাল, খসড়া তালিকায়।',
      en: '[DEMO] Aromatic Chinigura rice from Dinajpur, kept as a draft.',
    },
    category: 'rice',
    price: 150,
    unit: 'kg',
    stock: 40,
    lowStockThreshold: 10,
    minOrderQty: 1,
    harvestDate: '2026-11-18',
    district: 'Dinajpur',
    variety: 'Chinigura',
    status: 'draft',
  },
  {
    name: { bn: '[DEMO] কাঁচা মরিচ', en: '[DEMO] Green Chilli' },
    description: {
      bn: '[DEMO] বগুড়ার কাঁচা মরিচ, বর্তমানে স্টক শেষ।',
      en: '[DEMO] Green chilli from Bogura, currently out of stock.',
    },
    category: 'vegetable',
    price: 60,
    unit: 'kg',
    stock: 0,
    lowStockThreshold: 10,
    minOrderQty: 1,
    harvestDate: '2026-11-28',
    district: 'Bogura',
    variety: 'BARI Morich-2',
    status: 'out_of_stock',
  },
];

export function demoProductId(uid: string, index: number): string {
  return `demo_prod_${uid}_${String(index).padStart(2, '0')}`;
}

export function demoProductIds(uid: string): string[] {
  return Array.from({ length: DEMO_PRODUCT_COUNT }, (_, index) => demoProductId(uid, index + 1));
}

export function buildDemoProducts(uid: string): DemoProductDefinition[] {
  return DEMO_PRODUCT_SPECS.map((spec, index) => ({
    docId: demoProductId(uid, index + 1),
    input: {
      name: { ...spec.name },
      category: spec.category,
      description: { ...spec.description },
      price: spec.price,
      unit: spec.unit,
      stock: spec.stock,
      lowStockThreshold: spec.lowStockThreshold,
      minOrderQty: spec.minOrderQty,
      harvestDate: spec.harvestDate,
      harvestInfo: { district: spec.district, variety: spec.variety },
      images: [],
      status: spec.status,
    },
  }));
}

export function parseSeedArgs(argv: readonly string[]): SeedOptions {
  let uid: string | undefined;
  let email: string | undefined;
  let cleanup = false;
  let allowNonEmulator = false;

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];

    if (token === '--cleanup') {
      cleanup = true;
      continue;
    }

    if (token === '--allow-non-emulator') {
      allowNonEmulator = true;
      continue;
    }

    if (token === '--uid' || token === '--email') {
      const value = argv[index + 1]?.trim();
      if (!value || value.startsWith('--')) {
        throw new Error(`${token} requires a value.`);
      }

      if (token === '--uid') {
        if (uid) throw new Error('--uid may only be supplied once.');
        uid = value;
      } else {
        if (email) throw new Error('--email may only be supplied once.');
        email = value;
      }
      index += 1;
      continue;
    }

    throw new Error(`Unknown argument: ${token}`);
  }

  if (uid && email) {
    throw new Error('Use either --uid or --email, not both.');
  }

  if (!uid && !email) {
    throw new Error(
      'Usage: npm run seed:demo-products -- (--uid <firebase-uid> | --email <farmer-email>) [--cleanup] [--allow-non-emulator]',
    );
  }

  return { uid, email, cleanup, allowNonEmulator };
}

export function assertSeedSafety(input: SeedSafetyInput): void {
  if (input.nodeEnv === 'production') {
    throw new Error('seed:demo-products always refuses to run with NODE_ENV=production.');
  }

  if (!input.firestoreEmulatorHost && !input.allowNonEmulator) {
    throw new Error(
      'seed:demo-products requires FIRESTORE_EMULATOR_HOST. Start the local emulators ' +
        '(npm run emulators) and point FIRESTORE_EMULATOR_HOST at them, or pass ' +
        '--allow-non-emulator to target the configured Firebase development project. ' +
        'Never use production credentials with this script.',
    );
  }
}

export function buildCleanupCommand(uid: string, allowNonEmulator: boolean): string {
  const parts = ['npm', 'run', 'seed:demo-products', '--', '--uid', uid, '--cleanup'];
  if (allowNonEmulator) parts.push('--allow-non-emulator');
  return parts.join(' ');
}

function isDemoProductData(name: unknown): boolean {
  if (!name || typeof name !== 'object') return false;
  const localized = name as { bn?: unknown; en?: unknown };
  return [localized.bn, localized.en].some(
    (value) => typeof value === 'string' && value.startsWith(DEMO_PRODUCT_PREFIX),
  );
}

function printSeedSummary(
  uid: string,
  definitions: DemoProductDefinition[],
  options: SeedOptions,
): void {
  console.log(`seed:demo-products seeded ${definitions.length} products for farmer ${uid}:`);
  console.table(
    definitions.map(({ docId, input }) => ({
      status: input.status,
      category: input.category,
      unit: input.unit,
      name: input.name.en,
      docId,
    })),
  );

  const counts = definitions.reduce<Record<string, number>>((total, definition) => {
    const status = definition.input.status;
    total[status] = (total[status] ?? 0) + 1;
    return total;
  }, {});

  console.log(
    `Statuses: active=${counts.active ?? 0}, draft=${counts.draft ?? 0}, out_of_stock=${counts.out_of_stock ?? 0}`,
  );
  console.log('Cleanup command (run from backend/):');
  console.log(`  ${buildCleanupCommand(uid, options.allowNonEmulator)}`);
}

function printCleanupSummary(
  uid: string,
  deleted: string[],
  skipped: Array<{ docId: string; reason: string }>,
): void {
  console.log(`seed:demo-products cleanup for farmer ${uid}:`);
  console.log(`  deleted: ${deleted.length}`);
  console.log(`  skipped: ${skipped.length}`);
  if (deleted.length > 0) {
    console.table(deleted.map((docId) => ({ docId })));
  }
  if (skipped.length > 0) {
    console.table(skipped.map(({ docId, reason }) => ({ docId, reason })));
  }
}

async function main(): Promise<void> {
  const options = parseSeedArgs(process.argv.slice(2));

  // Load backend/.env before the safety check so emulator hosts and NODE_ENV
  // configured there are honored. Existing shell values still win.
  const { config: loadEnv } = await import('dotenv');
  loadEnv({ path: path.resolve(__dirname, '../../.env'), override: false });

  assertSeedSafety({
    nodeEnv: process.env.NODE_ENV,
    firestoreEmulatorHost: process.env.FIRESTORE_EMULATOR_HOST,
    allowNonEmulator: options.allowNonEmulator,
  });

  const { getFirebaseAdmin } = await import('../config/firebase.js');
  const { auth, firestore } = getFirebaseAdmin();

  let uid = options.uid;
  if (!uid && options.email) {
    if (process.env.FIRESTORE_EMULATOR_HOST && !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
      throw new Error(
        'seed:demo-products requires FIREBASE_AUTH_EMULATOR_HOST when --email is used with the Auth emulator.',
      );
    }

    const user = await auth.getUserByEmail(options.email).catch(() => undefined);
    if (!user) {
      throw new Error(`No Firebase Auth user exists for ${options.email}.`);
    }
    uid = user.uid;
  }

  if (!uid) {
    throw new Error('Could not resolve a farmer UID.');
  }

  const profile = await firestore.collection('users').doc(uid).get();
  if (!profile.exists) {
    throw new Error(`Farmer profile users/${uid} does not exist.`);
  }

  const role = profile.get('role');
  if (role !== 'farmer') {
    throw new Error(`users/${uid} has role "${String(role)}"; only farmers can be seeded.`);
  }

  if (options.cleanup) {
    const deleted: string[] = [];
    const skipped: Array<{ docId: string; reason: string }> = [];

    for (const docId of demoProductIds(uid)) {
      const reference = firestore.collection('products').doc(docId);
      const snapshot = await reference.get();
      if (!snapshot.exists) continue;

      const sellerId = snapshot.get('sellerId');
      if (sellerId !== uid) {
        skipped.push({ docId, reason: 'belongs to a different seller' });
        continue;
      }

      if (!isDemoProductData(snapshot.get('name'))) {
        skipped.push({ docId, reason: 'name is not prefixed [DEMO]' });
        continue;
      }

      await reference.delete();
      deleted.push(docId);
    }

    printCleanupSummary(uid, deleted, skipped);
    return;
  }

  const { FieldValue } = await import('firebase-admin/firestore');
  const definitions = buildDemoProducts(uid);

  for (const definition of definitions) {
    const now = FieldValue.serverTimestamp();
    await firestore
      .collection('products')
      .doc(definition.docId)
      .set({
        ...definition.input,
        id: definition.docId,
        sellerId: uid,
        ratingSummary: { average: 0, count: 0 },
        deleted: false,
        createdAt: now,
        updatedAt: now,
      });
  }

  printSeedSummary(uid, definitions, options);
}

if (require.main === module) {
  main().catch((error: unknown) => {
    console.error(
      `[seed:demo-products] ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exitCode = 1;
  });
}
