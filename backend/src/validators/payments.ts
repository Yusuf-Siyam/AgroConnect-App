import { z } from 'zod';

import { PAYMENT_PROVIDERS, PAYMENT_STATUSES } from '../types/payments';

export const paymentIdParamSchema = z.object({ paymentId: z.string().min(1) }).strict();
export const orderIdParamSchema = z.object({ orderId: z.string().min(1) }).strict();

export const paymentHistoryQuerySchema = z
  .object({
    status: z.enum(PAYMENT_STATUSES).optional(),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .strict();

export const initiatePaymentSchema = z
  .object({
    orderId: z.string().min(1),
    provider: z.enum(PAYMENT_PROVIDERS),
    /**
     * Client-supplied idempotency key prevents duplicate initiation attempts.
     * UUID keeps format consistent with checkout ids.
     */
    idempotencyKey: z.string().uuid(),
  })
  .strict();

/**
 * Placeholder gateway callback. Real gateways post provider-specific signed
 * payloads; this test-double contract keeps verification server-side and
 * deterministic without real credentials.
 */
export const paymentCallbackSchema = z
  .object({
    provider: z.enum(PAYMENT_PROVIDERS),
    gatewayReference: z.string().min(1).max(200),
    providerPaymentId: z.string().min(1).max(200),
    idempotencyKey: z.string().uuid(),
    /**
     * Test-double verification token. The server computes the expected token
     * from a placeholder secret and callback payload; it never trusts client
     * success flags.
     */
    verificationToken: z.string().min(16).max(512),
  })
  .strict();

export const refundPaymentSchema = z
  .object({
    reason: z.string().trim().min(3).max(200),
  })
  .strict();

export type InitiatePaymentInput = z.infer<typeof initiatePaymentSchema>;
export type PaymentCallbackInput = z.infer<typeof paymentCallbackSchema>;
export type PaymentHistoryQuery = z.infer<typeof paymentHistoryQuerySchema>;
export type RefundPaymentInput = z.infer<typeof refundPaymentSchema>;
