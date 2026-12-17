import type { Order, OrderStatus } from './order';

export const PAYMENT_PROVIDERS = ['bkash', 'nagad'] as const;
export type PaymentProvider = (typeof PAYMENT_PROVIDERS)[number];

export const PAYMENT_STATUSES = [
  'initiated',
  'verification_pending',
  'verified',
  'failed',
  'refunded',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export type PaymentRecord = {
  id: string;
  orderId: string;
  buyerId: string;
  sellerIds: string[];
  provider: PaymentProvider;
  status: PaymentStatus;
  amount: number;
  deliveryFee: number;
  totalCharge: number;
  currency: 'BDT';
  idempotencyKey: string;
  gatewayReference: string;
  providerPaymentId?: string;
  verificationSource?: 'callback';
  verifiedAt?: string;
  failedReason?: string;
  refundedAt?: string;
  refundReason?: string;
  createdAt: string;
  updatedAt: string;
};

export type PaymentHistoryResponse = {
  items: PaymentRecord[];
  total: number;
  limit: number;
  offset: number;
};

export type InitiatePaymentResponse = {
  payment: PaymentRecord;
  order: Order;
  /**
   * Placeholder checkout handoff. Real gateway redirect/SDK params belong in
   * Phase 07B production integration after credentials are configured.
   */
  gateway: {
    provider: PaymentProvider;
    mode: 'test_double';
    reference: string;
    callbackPath: string;
  };
};

export type PaymentCallbackResponse = {
  payment: PaymentRecord;
  order: Order;
  deliveryJobCreated: boolean;
  idempotent: boolean;
};

export type RefundPaymentResponse = {
  payment: PaymentRecord;
  order: Order;
  idempotent: boolean;
};

export type PaymentTransitionInput = {
  orderBefore: OrderStatus;
  orderAfter: OrderStatus;
};
