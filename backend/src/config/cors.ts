const LOCAL_WEB_ORIGIN = /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$/i;

/**
 * Production uses only the explicit CORS_ORIGINS allowlist. In every other
 * environment, Expo web may move to another local port (for example 8082 when
 * 8081 is busy), so any localhost/127.0.0.1 origin is accepted in addition to
 * the configured allowlist. Requests without an Origin header (mobile apps,
 * curl) are not browser CORS requests and are passed through.
 */
export function isCorsOriginAllowed(
  origin: string | undefined,
  nodeEnv: string,
  configuredOrigins: readonly string[],
): boolean {
  if (!origin) return true;
  if (configuredOrigins.includes(origin)) return true;
  if (nodeEnv === 'production') return false;
  return LOCAL_WEB_ORIGIN.test(origin);
}
