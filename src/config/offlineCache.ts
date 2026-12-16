/** Owner-confirmable public value; defaults match backend/src/config/advancedFeatures.ts. */
const DEFAULT_MAX_AGE_HOURS = 24;
const MIN_MAX_AGE_HOURS = 1;
const MAX_MAX_AGE_HOURS = 24 * 30;

function parseMaxAgeHours(raw: string | undefined): number {
  if (!raw || raw.trim() === '') return DEFAULT_MAX_AGE_HOURS;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < MIN_MAX_AGE_HOURS || value > MAX_MAX_AGE_HOURS) {
    return DEFAULT_MAX_AGE_HOURS;
  }
  return value;
}

export const OFFLINE_CACHE_STORAGE_KEY = 'agroconnect-query-cache-v1';
export const offlineCacheMaxAgeHours = parseMaxAgeHours(
  process.env.EXPO_PUBLIC_OFFLINE_CACHE_MAX_AGE_HOURS,
);
export const offlineCacheMaxAgeMs = offlineCacheMaxAgeHours * 60 * 60 * 1000;
