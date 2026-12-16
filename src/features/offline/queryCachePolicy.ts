/**
 * Allow-list for persisted TanStack Query reads.
 *
 * Each entry is an explicit query-key prefix: every segment in the prefix must
 * match exactly, in order. Anything not listed here (users, orders, chats,
 * notifications, reputation, groups, emergency, batches, writes) is never
 * written to device storage.
 */
export const PERSISTED_QUERY_PREFIXES: readonly (readonly string[])[] = [
  ['buyer', 'categories'],
  ['buyer', 'marketplace'],
  ['buyer', 'product'],
  ['farmer', 'products'],
  ['farmer', 'product'],
  ['farmer', 'inventory'],
  ['farmer', 'weather'],
  ['farmer', 'market', 'history'],
  ['farmer', 'market', 'comparison'],
  ['farmer', 'market', 'prediction'],
  ['guides'],
];

export function isPersistableQueryKey(queryKey: readonly unknown[]): boolean {
  return PERSISTED_QUERY_PREFIXES.some(
    (prefix) =>
      queryKey.length >= prefix.length && prefix.every((segment, index) => queryKey[index] === segment),
  );
}
