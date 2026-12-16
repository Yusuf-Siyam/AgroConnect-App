import { PRODUCT_CATEGORIES } from '../constants/categories';
import { getFirebaseAdmin } from '../config/firebase';
import { HttpError } from '../middleware/error';
import type { CategoryResponse, FarmerProfile, RatingSummary } from '../types/marketplace';
import type { ProductListResponse } from '../types/product';
import type { MarketplaceQuery } from '../validators/marketplace';
import { getActiveEmergencyListingForProduct } from './emergencyListing';
import { isHiddenByModeration, parseStoredProduct } from './product';
import { getEffectiveProductPrice } from './pricing';
import { getFarmerReputation } from './reputation';

function productsCollection() {
  const { firestore } = getFirebaseAdmin();
  return firestore.collection('products');
}

export function listCategories(): CategoryResponse {
  return { items: PRODUCT_CATEGORIES.map((category) => ({ ...category })) };
}

/**
 * Buyer-facing marketplace. Only active products are queried; deleted,
 * zero-stock and out-of-stock products remain hidden. A single-field equality
 * query is used because the result set is already filtered, sorted and
 * paginated in memory. This keeps the endpoint working when a production
 * composite index is still building or has drifted out of sync.
 */
export async function listMarketplaceProducts(query: MarketplaceQuery): Promise<ProductListResponse> {
  const snapshot = await productsCollection().where('status', '==', 'active').get();

  const needle = query.search?.toLocaleLowerCase();
  const districtNeedle = query.district?.toLocaleLowerCase();

  const candidates = snapshot.docs
    .map((document) => parseStoredProduct(document.data()))
    .filter((product) => {
      if (product.deleted) return false;
      if (query.inStock !== false && product.stock <= 0) return false;
      if (query.category && product.category !== query.category) return false;
      if (query.unit && product.unit !== query.unit) return false;
      if (
        districtNeedle &&
        !product.harvestInfo.district.toLocaleLowerCase().includes(districtNeedle)
      ) {
        return false;
      }
      if (!needle) return true;
      return [product.name.bn, product.name.en, product.category, product.harvestInfo.variety]
        .join(' ')
        .toLocaleLowerCase()
        .includes(needle);
    });

  const moderationFlags = await Promise.all(
    candidates.map(async (product) => ({ product, hidden: await isHiddenByModeration(product.id) })),
  );

  const products = (
    await Promise.all(
      moderationFlags.filter((entry) => !entry.hidden).map(async ({ product }) => {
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
        };
      }),
    )
  ).filter((product) => {
    if (query.minPrice !== undefined && product.price < query.minPrice) return false;
    if (query.maxPrice !== undefined && product.price > query.maxPrice) return false;
    return true;
  });

  if (query.sort === 'price_asc') {
    products.sort((left, right) => left.price - right.price);
  } else if (query.sort === 'price_desc') {
    products.sort((left, right) => right.price - left.price);
  } else {
    products.sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }

  return {
    items: products.slice(query.offset, query.offset + query.limit),
    total: products.length,
    limit: query.limit,
    offset: query.offset,
  };
}

/** Only the safe, public subset of a farmer's profile is ever returned. */
export async function getPublicFarmerProfile(farmerId: string): Promise<FarmerProfile> {
  const { firestore } = getFirebaseAdmin();
  const snapshot = await firestore.collection('users').doc(farmerId).get();
  if (!snapshot.exists || snapshot.get('role') !== 'farmer') {
    throw new HttpError(404, 'FARMER_NOT_FOUND', 'Farmer profile not found.');
  }

  const data = snapshot.data() ?? {};
  const rating = data.ratingSummary as RatingSummary | undefined;
  const ratingSummary: RatingSummary = {
    average:
      typeof rating?.average === 'number' && Number.isFinite(rating.average)
        ? rating.average
        : 0,
    count:
      typeof rating?.count === 'number' && Number.isInteger(rating.count) && rating.count >= 0
        ? rating.count
        : 0,
  };

  // Single equality only; active/deleted are filtered in memory so a pending
  // sellerId+deleted+status composite index cannot break the profile endpoint.
  const activeProducts = await productsCollection().where('sellerId', '==', farmerId).get();
  let productCount = 0;
  for (const document of activeProducts.docs) {
    if (document.get('deleted') === true || document.get('status') !== 'active') continue;
    if (await isHiddenByModeration(document.id)) continue;
    productCount += 1;
  }

  const profile: FarmerProfile = {
    id: farmerId,
    displayName: typeof data.displayName === 'string' ? data.displayName : '',
    ratingSummary,
    productCount,
    reputation: await getFarmerReputation(farmerId),
  };

  const district = data.district;
  if (typeof district === 'string' && district.trim()) profile.district = district;
  const photoURL = data.photoURL;
  if (typeof photoURL === 'string' && photoURL.trim()) profile.photoURL = photoURL;

  return profile;
}

