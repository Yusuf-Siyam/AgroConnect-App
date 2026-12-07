const DEFAULT_API_PORT = 4000;
const ANDROID_EMULATOR_HOST = '10.0.2.2';

export type ApiBaseUrlResolution = {
  baseUrl: string;
  fallbackApplied: boolean;
};

type ResolveApiBaseUrlInput = {
  configuredUrl?: string | null;
  isDev: boolean;
  isWeb: boolean;
  hostname?: string | null;
  defaultPort?: number;
};

function trimTrailingSlashes(value: string): string {
  return value.trim().replace(/\/+$/, '');
}

function localHost(hostname: string | null | undefined): string {
  const value = hostname?.trim() || 'localhost';
  return value.includes(':') && !value.startsWith('[') ? `[${value}]` : value;
}

/**
 * The API base URL is normally explicit. In a development browser an empty
 * value or the Android-emulator-only 10.0.2.2 host is rewritten to the host
 * that served Expo Web, keeping the configured port. Production builds are
 * never rewritten.
 */
export function resolveApiBaseUrl({
  configuredUrl,
  isDev,
  isWeb,
  hostname,
  defaultPort = DEFAULT_API_PORT,
}: ResolveApiBaseUrlInput): ApiBaseUrlResolution {
  const configured = configuredUrl?.trim() ?? '';

  if (!isDev) {
    return { baseUrl: configured, fallbackApplied: false };
  }

  if (!isWeb) {
    return { baseUrl: trimTrailingSlashes(configured), fallbackApplied: false };
  }

  if (configured) {
    try {
      // Accept a host:port value without a scheme so its port is preserved too.
      const candidate = /^[a-z][a-z\d+.-]*:\/\//i.test(configured) ? configured : `http://${configured}`;
      const parsed = new URL(candidate);
      if (parsed.hostname !== ANDROID_EMULATOR_HOST) {
        return { baseUrl: trimTrailingSlashes(parsed.toString()), fallbackApplied: false };
      }
      const port = parsed.port || String(defaultPort);
      // 10.0.2.2 always means the local Android-emulator development API,
      // which is plain HTTP; never carry an https scheme into the fallback.
      return {
        baseUrl: `http://${localHost(hostname)}:${port}`,
        fallbackApplied: true,
      };
    } catch {
      // A malformed development URL must not strand Expo Web. Fall through to
      // the same local default used when the value is empty.
    }
  }

  return {
    baseUrl: `http://${localHost(hostname)}:${defaultPort}`,
    fallbackApplied: true,
  };
}
