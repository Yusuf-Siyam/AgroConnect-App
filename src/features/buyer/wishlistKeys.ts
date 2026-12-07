import type { ProductList } from './types';

export const wishlistKeys = {
  all: ['buyer', 'wishlist'] as const,
  summary: ['buyer', 'wishlist', 'summary'] as const,
  paginated: ['buyer', 'wishlist', 'paginated'] as const,
};

/**
 * `useQuery` stores a single { items } page while `useInfiniteQuery` stores
 * { pages, pageParams }. Keep this check tolerant of either shape so a stale or
 * mismatched cache entry can never crash the product detail screen.
 */
export function isWishlistSaved(
  data: ProductList | null | undefined,
  productId: string,
): boolean {
  const items = data?.items;
  return Array.isArray(items) && items.some((product) => product.id === productId);
}
