import { z } from 'zod';

import { getFirebaseAdmin } from '../config/firebase';
import type {
  MarketComparisonResponse,
  MyPriceComparisonResponse,
  PriceHistoryResponse,
  PricePoint,
  PricePredictionResponse,
} from '../types/market';
import type { Product } from '../types/product';
import type {
  MarketComparisonQuery,
  MarketQuery,
  PricePredictionQuery,
} from '../validators/market';
import {
  buildMarketComparison,
  buildMyPriceComparison,
  normalizeMarketText,
  type MarketplacePriceProduct,
} from './marketComparison';
import { buildPricePrediction } from './marketPrediction';
import { parseStoredProduct, requireOwnedProduct } from './product';

type TimestampLike = { toDate?: () => Date };

/**
 * A single-field date scan needs no composite index on real Firebase. The cap
 * keeps the in-memory case-insensitive filtering and comparison bounded.
 */
const PRICE_HISTORY_SCAN_LIMIT = 1_000;

const storedPriceSchema = z.object({
  id: z.string().min(1),
  crop: z.string().min(1),
  district: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  price: z.number().finite().positive(),
  unit: z.enum(['kg', 'gram', 'mon', 'ton']),
  source: z.string().min(1),
  createdAt: z.unknown(),
  updatedAt: z.unknown(),
});

function toIsoString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') {
    const timestamp = value as TimestampLike;
    if (typeof timestamp.toDate === 'function') return timestamp.toDate().toISOString();
  }
  return new Date().toISOString();
}

function priceHistoryCollection() {
  const { firestore } = getFirebaseAdmin();
  return firestore.collection('priceHistory');
}

function productsCollection() {
  const { firestore } = getFirebaseAdmin();
  return firestore.collection('products');
}

function serializePrice(data: unknown): PricePoint | null {
  const parsed = storedPriceSchema.safeParse(data);
  if (!parsed.success) return null;
  return {
    ...parsed.data,
    createdAt: toIsoString(parsed.data.createdAt),
    updatedAt: toIsoString(parsed.data.updatedAt),
  };
}

async function loadStoredObservations(): Promise<PricePoint[]> {
  const snapshot = await priceHistoryCollection()
    .orderBy('date', 'desc')
    .limit(PRICE_HISTORY_SCAN_LIMIT)
    .get();

  return snapshot.docs
    .map((document) => serializePrice({ ...document.data(), id: document.id }))
    .filter((item): item is PricePoint => item !== null);
}

function toMarketplaceProduct(product: Product): MarketplacePriceProduct {
  return {
    id: product.id,
    sellerId: product.sellerId,
    category: product.category,
    price: product.price,
    unit: product.unit,
    stock: product.stock,
    status: product.status,
    deleted: product.deleted,
  };
}

/**
 * Uses one date-ordered scan and filters in memory. This avoids the fragile
 * compound crop/district/date index and matches casing variations safely.
 */
export async function listPriceHistory(query: MarketQuery): Promise<PriceHistoryResponse> {
  const observations = await loadStoredObservations();
  const crop = query.crop ? normalizeMarketText(query.crop) : undefined;
  const district = query.district ? normalizeMarketText(query.district) : undefined;

  const filtered = observations.filter((observation) => {
    if (crop && normalizeMarketText(observation.crop) !== crop) return false;
    if (district && normalizeMarketText(observation.district) !== district) return false;
    if (query.from && observation.date < query.from) return false;
    if (query.to && observation.date > query.to) return false;
    return true;
  });

  return {
    items: filtered.slice(query.offset, query.offset + query.limit),
    total: filtered.length,
    limit: query.limit,
    offset: query.offset,
  };
}

export async function getMarketComparison(
  query: MarketComparisonQuery,
): Promise<MarketComparisonResponse> {
  return buildMarketComparison(await loadStoredObservations(), {
    crop: query.crop,
    from: query.from,
    to: query.to,
  });
}

export async function getMyPriceComparison(
  farmerId: string,
  productId: string,
): Promise<MyPriceComparisonResponse> {
  const product = await requireOwnedProduct(farmerId, productId);
  const [observations, productSnapshot] = await Promise.all([
    loadStoredObservations(),
    productsCollection().where('status', '==', 'active').get(),
  ]);

  const marketplaceProducts = productSnapshot.docs
    .map((document) => parseStoredProduct(document.data()))
    .filter((candidate) => !candidate.deleted && candidate.stock > 0)
    .map(toMarketplaceProduct);

  return buildMyPriceComparison({
    farmerId,
    product,
    observations,
    marketplaceProducts,
  });
}

/**
 * Prediction reads the same real, date-ordered priceHistory scan as the
 * observed market screens. It never invokes Gemini or synthesizes observations.
 */
export async function getMarketPrediction(
  query: PricePredictionQuery,
): Promise<PricePredictionResponse> {
  return buildPricePrediction({
    crop: query.crop,
    district: query.district,
    unit: query.unit,
    observations: await loadStoredObservations(),
  });
}
