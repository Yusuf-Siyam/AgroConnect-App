import { randomUUID } from 'node:crypto';

import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';

import { getFirebaseAdmin } from '../config/firebase';
import { env } from '../config/env';
import { HttpError } from '../middleware/error';
import type {
  Product,
  ProductListResponse,
  ProductStatsResponse,
  ProductStatus,
  PublicProduct,
  StockHistoryEntry,
} from '../types/product';
import type {
  CreateProductInput,
  ProductQuery,
  StockAdjustmentInput,
  UpdateProductInput,
} from '../validators/product';
import { getCloudinaryService } from './cloudinary';
import { getFarmerReputation } from './reputation';

type TimestampLike = { toDate?: () => Date };

/**
 * Read-time schema. Older/partial documents are still valid products, so fields
 * that predate the current create form (or were omitted by a migration) fall
 * back to safe defaults instead of failing the whole marketplace response.
 */
const storedProductSchema = z.object({
  id: z.string().min(1),
  sellerId: z.string().min(1),
  name: z.object({ bn: z.string(), en: z.string() }),
  category: z.string(),
  description: z.object({ bn: z.string(), en: z.string() }),
  price: z.number(),
  unit: z.enum(['kg', 'gram', 'mon', 'ton']),
  stock: z.number().int().min(0),
  lowStockThreshold: z.number().int().min(0).default(5),
  minOrderQty: z.number().int().positive().default(1),
  harvestDate: z.string().default(''),
  harvestInfo: z
    .object({ district: z.string().default(''), variety: z.string().default('') })
    .default({ district: '', variety: '' }),
  images: z.array(z.string()).default([]),
  status: z.enum(['draft', 'active', 'out_of_stock']),
  ratingSummary: z
    .object({ average: z.number(), count: z.number().int().min(0) })
    .default({ average: 0, count: 0 }),
  deleted: z.boolean().default(false),
  deletedAt: z.string().optional(),
  createdAt: z.unknown().optional(),
  updatedAt: z.unknown().optional(),
});

function toIsoString(value: unknown): string {
  if (typeof value === 'string' && value.trim()) return value;
  if (value && typeof value === 'object') {
    const timestamp = value as TimestampLike;
    if (typeof timestamp.toDate === 'function') return timestamp.toDate().toISOString();
  }
  throw new Error('Product timestamp is missing or invalid');
}

function toStoredIsoString(value: unknown): string {
  try {
    return toIsoString(value);
  } catch {
    return new Date(0).toISOString();
  }
}

export function parseStoredProduct(data: unknown): Product {
  const raw = storedProductSchema.parse(data);
  return {
    ...raw,
    createdAt: toStoredIsoString(raw.createdAt),
    updatedAt: toStoredIsoString(raw.updatedAt),
  };
}

/**
 * A client may only attach Cloudinary images owned by this farmer and product.
 * The check is repeated server-side because signed uploads protect uploads,
 * not arbitrary URLs submitted in a product document.
 */
export function ownsProductImageUrl(url: string, sellerId: string, productId: string): boolean {
  try {
    getCloudinaryService().parseOwnedDeliveryUrl(url, sellerId, 'product', productId);
    return true;
  } catch {
    return false;
  }
}

function assertOwnedImages(images: string[] | undefined, sellerId: string, productId: string): void {
  if (!images) return;
  if (images.some((url) => !ownsProductImageUrl(url, sellerId, productId))) {
    throw new HttpError(
      400,
      'INVALID_IMAGE_URL',
      'Every image URL must belong to this farmer and product in Cloudinary.',
    );
  }
}

function statusForStock(status: ProductStatus, stock: number): ProductStatus {
  return stock === 0 ? 'out_of_stock' : status;
}

function productsCollection() {
  const { firestore } = getFirebaseAdmin();
  return firestore.collection('products');
}

export async function getProduct(productId: string): Promise<Product | null> {
  const snapshot = await productsCollection().doc(productId).get();
  if (!snapshot.exists || snapshot.get('deleted') === true) return null;
  return parseStoredProduct(snapshot.data());
}

export async function isHiddenByModeration(productId: string): Promise<boolean> {
  const { firestore } = getFirebaseAdmin();
  const snapshot = await firestore.collection('productModerations').doc(productId).get();
  if (!snapshot.exists) return false;
  return ['hidden', 'rejected'].includes(String(snapshot.get('status')));
}

/** Buyer-facing product detail: drafts, deleted and hidden products never leak. */
export async function requirePublicProduct(productId: string): Promise<PublicProduct> {
  const product = await getProduct(productId);
  if (!product || product.status !== 'active' || product.deleted || (await isHiddenByModeration(productId))) {
    throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
  }
  const { getActiveEmergencyListingForProduct } = await import('./emergencyListing.js');
  const { getEffectiveProductPrice } = await import('./pricing.js');
  const listing = await getActiveEmergencyListingForProduct(product.id);
  const effective = getEffectiveProductPrice(product, listing);
  return {
    ...product,
    price: effective.unitPrice,
    emergency: listing
      ? {
          id: listing.id,
          discountPercent: listing.discountPercent,
          discountedPrice: listing.discountedPrice,
          expiresAt: listing.expiresAt,
          availableQty: Math.max(0, listing.availableQty - listing.soldQty),
        }
      : undefined,
    reputation: await getFarmerReputation(product.sellerId),
  };
}

export async function requireOwnedProduct(sellerId: string, productId: string): Promise<Product> {
  const product = await getProduct(productId);
  if (!product || product.sellerId !== sellerId) {
    throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
  }
  return product;
}

export async function listProducts(sellerId: string, query: ProductQuery): Promise<ProductListResponse> {
  // One single-field equality query, then filter/sort in memory. Farmers have a
  // small product set, and this avoids any fragile composite index on real
  // Firebase (sellerId+deleted+status+createdAt) when indexes are pending.
  const snapshot = await productsCollection().where('sellerId', '==', sellerId).get();
  const needle = query.search?.toLocaleLowerCase();
  const products = snapshot.docs
    .map((document) => parseStoredProduct(document.data()))
    .filter((product) => {
      if (product.deleted) return false;
      if (query.status && product.status !== query.status) return false;
      if (!needle) return true;
      return [product.name.bn, product.name.en, product.category, product.harvestInfo.variety]
        .join(' ')
        .toLocaleLowerCase()
        .includes(needle);
    })
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));

  return {
    items: products.slice(query.offset, query.offset + query.limit),
    total: products.length,
    limit: query.limit,
    offset: query.offset,
  };
}

export async function getProductStats(sellerId: string): Promise<ProductStatsResponse> {
  // Single equality only; deleted is filtered in memory to avoid a composite
  // index dependency on real Firebase.
  const snapshot = await productsCollection().where('sellerId', '==', sellerId).get();
  const products = snapshot.docs
    .map((document) => parseStoredProduct(document.data()))
    .filter((product) => !product.deleted);

  return {
    total: products.length,
    draft: products.filter((product) => product.status === 'draft').length,
    active: products.filter((product) => product.status === 'active').length,
    outOfStock: products.filter((product) => product.status === 'out_of_stock').length,
    lowStock: products.filter(
      (product) => product.stock > 0 && product.stock <= product.lowStockThreshold,
    ).length,
  };
}

export function assertImagesForActive(
  status: ProductStatus,
  images: string[] | undefined,
  required = env.productImageRequired,
): void {
  if (required && status === 'active' && (images?.length ?? 0) === 0) {
    throw new HttpError(
      400,
      'PRODUCT_IMAGE_REQUIRED',
      'At least one image is required when a product is active.',
    );
  }
}

export async function createProduct(
  sellerId: string,
  input: CreateProductInput,
): Promise<Product> {
  const productId = input.id ?? randomUUID();
  assertOwnedImages(input.images, sellerId, productId);
  const status = statusForStock(input.status, input.stock);
  assertImagesForActive(status, input.images);

  const reference = productsCollection().doc(productId);
  if ((await reference.get()).exists) {
    throw new HttpError(409, 'PRODUCT_EXISTS', 'A product with this id already exists.');
  }

  const { id: _ignoredId, ...fields } = input;
  const now = FieldValue.serverTimestamp();
  await reference.set({
    ...fields,
    id: productId,
    sellerId,
    status,
    deleted: false,
    createdAt: now,
    updatedAt: now,
  });

  return (await getProduct(productId))!;
}

export async function updateProduct(
  sellerId: string,
  productId: string,
  input: UpdateProductInput,
): Promise<Product> {
  const current = await requireOwnedProduct(sellerId, productId);
  assertOwnedImages(input.images, sellerId, productId);

  const nextStock = input.stock ?? current.stock;
  const nextStatus = statusForStock(input.status ?? current.status, nextStock);
  const nextImages = input.images ?? current.images;
  assertImagesForActive(nextStatus, nextImages);

  await productsCollection()
    .doc(productId)
    .set(
      {
        ...input,
        status: nextStatus,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );

  return (await getProduct(productId))!;
}

export async function softDeleteProduct(sellerId: string, productId: string): Promise<void> {
  await requireOwnedProduct(sellerId, productId);
  await productsCollection().doc(productId).set(
    {
      deleted: true,
      deletedAt: new Date().toISOString(),
      status: 'draft',
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
}

export async function adjustStock(
  sellerId: string,
  productId: string,
  input: StockAdjustmentInput,
): Promise<Product> {
  const { firestore } = getFirebaseAdmin();
  const productRef = productsCollection().doc(productId);

  await firestore.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(productRef);
    if (!snapshot.exists || snapshot.get('deleted') === true || snapshot.get('sellerId') !== sellerId) {
      throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
    }

    const previousQuantity = Number(snapshot.get('stock'));
    if (input.quantity < 0) {
      throw new HttpError(400, 'INVALID_STOCK', 'Stock cannot be negative.');
    }

    const currentStatus = snapshot.get('status') as ProductStatus;
    const nextStatus: ProductStatus =
      input.quantity === 0
        ? 'out_of_stock'
        : currentStatus === 'out_of_stock'
          ? 'active'
          : currentStatus;

    transaction.update(productRef, {
      stock: input.quantity,
      status: nextStatus,
      updatedAt: FieldValue.serverTimestamp(),
    });

    const historyRef = productRef.collection('stockHistory').doc();
    transaction.set(historyRef, {
      id: historyRef.id,
      productId,
      sellerId,
      actorId: sellerId,
      previousQuantity,
      newQuantity: input.quantity,
      reason: input.reason,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  });

  return (await getProduct(productId))!;
}

export async function listStockHistory(
  sellerId: string,
  productId: string,
  limit = 20,
): Promise<StockHistoryEntry[]> {
  await requireOwnedProduct(sellerId, productId);
  const snapshot = await productsCollection()
    .doc(productId)
    .collection('stockHistory')
    .orderBy('createdAt', 'desc')
    .limit(limit)
    .get();

  return snapshot.docs.map((document) => {
    const data = document.data();
    return {
      id: document.id,
      productId: String(data.productId),
      sellerId: String(data.sellerId),
      actorId: String(data.actorId),
      previousQuantity: Number(data.previousQuantity),
      newQuantity: Number(data.newQuantity),
      reason: String(data.reason),
      createdAt: toIsoString(data.createdAt),
      updatedAt: toIsoString(data.updatedAt),
    };
  });
}
