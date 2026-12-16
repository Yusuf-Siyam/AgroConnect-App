import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';

import {
  OFFLINE_CACHE_STORAGE_KEY,
  offlineCacheMaxAgeMs,
} from '@/config/offlineCache';
import { isPersistableQueryKey } from '@/features/offline/queryCachePolicy';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000 },
    mutations: { retry: 0 },
  },
});

export const queryPersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: OFFLINE_CACHE_STORAGE_KEY,
  throttleTime: 1_000,
});

/** Read-only allow-list; no mutations, errors or user/private-state queries. */
export const queryPersistenceOptions = {
  persister: queryPersister,
  maxAge: offlineCacheMaxAgeMs,
  dehydrateOptions: {
    shouldDehydrateQuery: (query: { queryKey: readonly unknown[]; state: { status: string } }) =>
      query.state.status === 'success' && isPersistableQueryKey(query.queryKey),
    shouldDehydrateMutation: () => false,
  },
};

/** Called by explicit sign-out and session expiry; never leaves a user cache behind. */
export async function clearOfflineCache(): Promise<void> {
  queryClient.clear();
  try {
    await queryPersister.removeClient();
  } catch (error) {
    // Storage failures must not prevent the user from leaving the app session.
    if (__DEV__) console.warn('[offline] cache clear failed', error);
  }
}
