import { api, assertApiConfigured, toApiError } from '@/services/api';

export type PaymentProvider = 'bkash' | 'nagad';
export type PaymentStatus = 'initiated' | 'verification_pending' | 'verified' | 'failed' | 'refunded';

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

export type InitiatePaymentResponse = {
  payment: PaymentRecord;
  order: unknown;
  gateway: {
    provider: PaymentProvider;
    mode: 'test_double';
    reference: string;
    callbackPath: string;
  };
};

export type PaymentHistoryResponse = {
  items: PaymentRecord[];
  total: number;
  limit: number;
  offset: number;
};

export type RefundPaymentResponse = {
  payment: PaymentRecord;
  order: unknown;
  idempotent: boolean;
};

export async function initiatePayment(input: {
  orderId: string;
  provider: PaymentProvider;
  idempotencyKey: string;
}): Promise<InitiatePaymentResponse> {
  assertApiConfigured();
  try {
    const response = await api.post('/api/payments/initiate', input);
    return response.data as InitiatePaymentResponse;
  } catch (error) {
    throw toApiError(error);
  }
}

export async function listMyPayments(params?: { status?: PaymentStatus; limit?: number; offset?: number }): Promise<PaymentHistoryResponse> {
  assertApiConfigured();
  try {
    const response = await api.get('/api/payments/history', { params });
    return response.data as PaymentHistoryResponse;
  } catch (error) {
    throw toApiError(error);
  }
}

export async function confirmTestPayment(paymentId: string): Promise<{ payment: PaymentRecord; order: unknown; deliveryJobCreated: boolean; idempotent: boolean }> {
  assertApiConfigured();
  try {
    const response = await api.post(`/api/payments/${paymentId}/confirm-test`, {});
    return response.data;
  } catch (error) {
    throw toApiError(error);
  }
}

export async function refundPayment(paymentId: string, reason: string): Promise<RefundPaymentResponse> {
  assertApiConfigured();
  try {
    const response = await api.post(`/api/payments/${paymentId}/refund`, { reason });
    return response.data as RefundPaymentResponse;
  } catch (error) {
    throw toApiError(error);
  }
}
