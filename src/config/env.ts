import { resolveApiBaseUrl } from './apiBaseUrl';

// Expo inlines statically referenced EXPO_PUBLIC_* variables at build time.
// Only non-secret values may be placed in these variables. Dynamic access
// (for example process.env[key]) is NOT inlined, so keep these explicit.
const configuredApiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL ?? '';

// React Native defines a global `window` but no `document`; a browser has both.
// Avoid importing react-native here so the Node test runner never has to parse
// its Flow-typed entry point.
const isWeb = typeof window !== 'undefined' && typeof document !== 'undefined';
// Metro replaces __DEV__ at build time; guard the identifier so the Node test
// runner (which imports this module) does not crash on an undefined global.
const isDev = typeof __DEV__ !== 'undefined' ? __DEV__ : false;

const resolvedApiBaseUrl = resolveApiBaseUrl({
  configuredUrl: configuredApiBaseUrl,
  isDev,
  isWeb,
  hostname: isWeb ? window.location.hostname : undefined,
});

if (isDev && resolvedApiBaseUrl.fallbackApplied) {
  console.info(`[API] Using local development API base URL ${resolvedApiBaseUrl.baseUrl}`);
}

// Public Firebase web-app config: safe to ship in the client bundle.
// Firebase Security Rules and backend authorization are the real access control.
const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '',
};

const useEmulator = process.env.EXPO_PUBLIC_USE_EMULATOR === 'true';

export const env = {
  apiBaseUrl: resolvedApiBaseUrl.baseUrl,
  isApiConfigured: resolvedApiBaseUrl.baseUrl.length > 0,
  useEmulator,
  firebaseConfig,
  isFirebaseConfigured: Object.values(firebaseConfig).every((value) => value.length > 0),
} as const;

export type FirebasePublicConfig = typeof env.firebaseConfig;
