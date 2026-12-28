import type { TranslationKey } from '@/i18n';

const apiErrorKeys: Record<string, TranslationKey> = {
  'api/not-configured': 'error.apiNotConfigured',
  NETWORK_ERROR: 'error.network',
  OFFLINE_WRITE_BLOCKED: 'error.offlineWriteBlocked',
  VALIDATION_ERROR: 'admin.error.validation',
  UNAUTHORIZED: 'error.unauthorized',
  FORBIDDEN: 'error.forbidden',
  RATE_LIMITED: 'admin.error.rateLimited',
  INVALID_RESPONSE: 'error.invalidResponse',
  USER_NOT_FOUND: 'admin.error.userNotFound',
  PRODUCT_NOT_FOUND: 'admin.error.productNotFound',
  ORDER_NOT_FOUND: 'admin.error.orderNotFound',
  REPORT_NOT_FOUND: 'admin.error.reportNotFound',
  REPORT_ALREADY_CLOSED: 'admin.error.reportClosed',
  ADMIN_VERIFICATION_REQUIRED: 'admin.error.adminVerification',
  SELF_VERIFICATION_CHANGE: 'admin.error.selfVerification',
  FARMER_NOT_FOUND: 'admin.error.farmerNotFound',
};

export function adminApiErrorKey(code: string | undefined): TranslationKey {
  return (code && apiErrorKeys[code]) || 'error.generic';
}

const validationKeys = new Set<TranslationKey>([
  'admin.validation.reasonRequired',
  'admin.validation.noteRequired',
  'admin.validation.detailsRequired',
]);

export function adminValidationKey(message: string | undefined): TranslationKey {
  if (message && validationKeys.has(message as TranslationKey)) return message as TranslationKey;
  return 'error.generic';
}
