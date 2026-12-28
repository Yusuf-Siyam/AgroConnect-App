import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

import { FieldValue, type DocumentData } from 'firebase-admin/firestore';
import { z } from 'zod';

import { getFirebaseAdmin } from '../config/firebase';
import { HttpError } from '../middleware/error';
import type { Order, OrderStatus } from '../types/order';
import type {
  InitiatePaymentResponse,
  PaymentCallbackResponse,
  PaymentHistoryResponse,
  PaymentProvider,
  PaymentRecord,
  PaymentStatus,
  RefundPaymentResponse,
} from '../types/payments';
import { toKilograms } from '../utils/units';
import { calculateDeliveryFee, roundMoney } from '../config/deliveryPricing';
import { haversineDistanceKm } from '../utils/geo';
import { createDeliveryJobForOrder } from './delivery';
import { notifyUser } from './notifications';
import { createStatusEvent, getOrder, ordersCollection, serializeOrder } from './order';
import { recomputeFarmerReputationsForOrder } from './reputation';
import { assertAllowedOrderTransition } from './orderStatus';
import type {
  InitiatePaymentInput,
  PaymentCallbackInput,
  PaymentHistoryQuery,
  RefundPaymentInput,
} from '../validators/payments';

type TimestampLike = { toDate?: () => Date };

const PAYMENT_PLACEHOLDER_SECRET = 'phase07b-test-double-placeholder-secret';
const PAYMENT_CALLBACK_PATH = '/api/payments/callback';
const DIRECT_DELIVERY_DISTANCE_KM = 10;

const storedPaymentSchema = z
  .object({
    id: z.string().min(1),
    orderId: z.string().min(1),
    buyerId: z.string().min(1),
    sellerIds: z.array(z.string()).default([]),
    provider: z.enum(['bkash', 'nagad']),
    status: z.enum(['initiated', 'verification_pending', 'verified', 'failed', 'refunded']),
    amount: z.number().nonnegative(),
    deliveryFee: z.number().nonnegative(),
    totalCharge: z.number().nonnegative(),
    currency: z.literal('BDT').default('BDT'),
    idempotencyKey: z.string().min(1),
    gatewayReference: z.string().min(1),
    providerPaymentId: z.string().optional(),
    verificationSource: z.literal('callback').optional(),
    verifiedAt: z.string().optional(),
    failedReason: z.string().optional(),
    refundedAt: z.string().optional(),
    refundReason: z.string().optional(),
    createdAt: z.unknown(),
    updatedAt: z.unknown(),
  })
  .passthrough();

function toIsoString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') {
    const timestamp = value as TimestampLike;
    if (typeof timestamp.toDate === 'function') return timestamp.toDate().toISOString();
  }
  throw new Error('Payment timestamp is missing or invalid');
}

function paymentsCollection() {
  return getFirebaseAdmin().firestore.collection('payments');
}

function paymentDoc(paymentId: string) {
  return paymentsCollection().doc(paymentId);
}

function paymentByOrderRef(orderId: string) {
  return paymentsCollection().doc(`order_${orderId}`);
}

function callbackEventRef(provider: PaymentProvider, gatewayReference: string) {
  const id = createHash('sha256').update(`${provider}:${gatewayReference}`).digest('hex');
  return getFirebaseAdmin().firestore.collection('paymentGatewayEvents').doc(id);
}

/** Null-safe parser shared by admin monitoring without failing on malformed records. */
export function parseStoredPayment(id: string, data: DocumentData): PaymentRecord | null {
  const parsed = storedPaymentSchema.safeParse({ id, ...data });
  if (!parsed.success) return null;
  try {
    return {
      ...parsed.data,
      createdAt: toIsoString(parsed.data.createdAt),
      updatedAt: toIsoString(parsed.data.updatedAt),
    };
  } catch {
    return null;
  }
}

function serializePayment(id: string, data: DocumentData): PaymentRecord {
  const raw = storedPaymentSchema.parse({ id, ...data });
  return {
    ...raw,
    createdAt: toIsoString(raw.createdAt),
    updatedAt: toIsoString(raw.updatedAt),
  };
}

function assertBuyerOwnsOrder(order: Order, buyerId: string): void {
  if (order.buyerId !== buyerId) {
    throw new HttpError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  }
}

function assertVisiblePayment(payment: PaymentRecord, uid: string, role: string): void {
  if (role === 'admin') return;
  if (role === 'buyer' && payment.buyerId === uid) return;
  if (role === 'farmer' && payment.sellerIds.includes(uid)) return;
  throw new HttpError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
}

function normalizeCoordPair(
  pickup: { latitude?: number; longitude?: number } | undefined,
  dropoff: { latitude?: number; longitude?: number } | undefined,
): { distanceKm: number; estimated: boolean } {
  const hasPickup =
    typeof pickup?.latitude === 'number' && typeof pickup?.longitude === 'number';
  const hasDropoff =
    typeof dropoff?.latitude === 'number' && typeof dropoff?.longitude === 'number';

  if (hasPickup && hasDropoff) {
    return {
      distanceKm: haversineDistanceKm(
        { latitude: pickup!.latitude!, longitude: pickup!.longitude! },
        { latitude: dropoff!.latitude!, longitude: dropoff!.longitude! },
      ),
      estimated: false,
    };
  }

  // Phase 08 delivery UI can capture coordinates later; until then use the
  // owner-confirmable placeholder distance so fee calculation is deterministic.
  return { distanceKm: DIRECT_DELIVERY_DISTANCE_KM, estimated: true };
}

export function calculateOrderDeliveryFee(order: Order): {
  deliveryFee: number;
  distanceKm: number;
  estimatedDistance: boolean;
  totalWeightKg: number;
} {
  if (!order.deliveryAddress) {
    throw new HttpError(400, 'DELIVERY_ADDRESS_REQUIRED', 'Delivery address is required before payment.');
  }
  let totalWeightKg = 0;
  for (const item of order.items) {
    totalWeightKg += toKilograms(item.quantity, item.unit as never);
  }
  totalWeightKg = Math.round(totalWeightKg * 100) / 100;
  const { distanceKm, estimated } = normalizeCoordPair(order.pickupAddress, order.deliveryAddress);
  const deliveryFee = calculateDeliveryFee(distanceKm, totalWeightKg);
  return { deliveryFee, distanceKm, estimatedDistance: estimated, totalWeightKg };
}

export function createGatewayReference(provider: PaymentProvider, orderId: string, idempotencyKey: string): string {
  const digest = createHash('sha256').update(`${provider}:${orderId}:${idempotencyKey}`).digest('hex').slice(0, 24);
  return `${provider}_test_${digest}`;
}

export function computeCallbackVerificationToken(input: {
  provider: PaymentProvider;
  orderId: string;
  gatewayReference: string;
  providerPaymentId: string;
  idempotencyKey: string;
}): string {
  const payload = [
    input.provider,
    input.orderId,
    input.gatewayReference,
    input.providerPaymentId,
    input.idempotencyKey,
  ].join('|');
  return createHmac('sha256', PAYMENT_PLACEHOLDER_SECRET).update(payload).digest('hex');
}

function tokensEqual(expected: string, received: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  return a.length === b.length && timingSafeEqual(a, b);
}

function verifyCallbackSignature(payment: PaymentRecord, input: PaymentCallbackInput): void {
  if (payment.provider !== input.provider) {
    throw new HttpError(400, 'INVALID_CALLBACK_PROVIDER', 'Callback provider does not match the payment.');
  }
  if (payment.gatewayReference !== input.gatewayReference) {
    throw new HttpError(400, 'INVALID_GATEWAY_REFERENCE', 'Callback reference does not match the payment.');
  }
  if (payment.idempotencyKey !== input.idempotencyKey) {
    throw new HttpError(400, 'INVALID_IDEMPOTENCY_KEY', 'Callback idempotency key does not match the payment.');
  }

  const expected = computeCallbackVerificationToken({
    provider: payment.provider,
    orderId: payment.orderId,
    gatewayReference: payment.gatewayReference,
    providerPaymentId: input.providerPaymentId,
    idempotencyKey: payment.idempotencyKey,
  });
  if (!tokensEqual(expected, input.verificationToken)) {
    // No fake success: invalid signature never mutates order/payment state.
    throw new HttpError(403, 'INVALID_CALLBACK_SIGNATURE', 'Payment callback verification failed.');
  }
}

function getPaymentIdempotencyKey(orderId: string, idempotencyKey: string): string {
  return createHash('sha256').update(`payment:init:${orderId}:${idempotencyKey}`).digest('hex');
}

async function getPayment(paymentId: string): Promise<PaymentRecord | null> {
  const snapshot = await paymentDoc(paymentId).get();
  return snapshot.exists ? serializePayment(snapshot.id, snapshot.data()!) : null;
}

async function getPaymentByOrderId(orderId: string): Promise<PaymentRecord | null> {
  const snapshot = await paymentsCollection().where('orderId', '==', orderId).limit(1).get();
  if (snapshot.empty) return null;
  const doc = snapshot.docs[0];
  return serializePayment(doc.id, doc.data());
}

export async function initiateOrderPayment(
  buyerId: string,
  input: InitiatePaymentInput,
): Promise<InitiatePaymentResponse> {
  const { firestore } = getFirebaseAdmin();
  const orderRef = ordersCollection().doc(input.orderId);
  const orderSnapshot = await orderRef.get();
  if (!orderSnapshot.exists) {
    throw new HttpError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  }
  const order = serializeOrder(orderSnapshot.data());
  assertBuyerOwnsOrder(order, buyerId);
  if (order.status !== 'accepted') {
    throw new HttpError(409, 'ORDER_NOT_PAYABLE', 'Only accepted orders can start payment.');
  }

  const existingByOrder = await getPaymentByOrderId(order.id);
  if (existingByOrder) {
    if (existingByOrder.status === 'verified' || existingByOrder.status === 'refunded') {
      throw new HttpError(409, 'PAYMENT_ALREADY_SETTLED', 'This order already has a settled payment.');
    }
    if (
      existingByOrder.idempotencyKey === input.idempotencyKey &&
      existingByOrder.provider === input.provider
    ) {
      return {
        payment: existingByOrder,
        order,
        gateway: {
          provider: existingByOrder.provider,
          mode: 'test_double',
          reference: existingByOrder.gatewayReference,
          callbackPath: PAYMENT_CALLBACK_PATH,
        },
      };
    }
    throw new HttpError(409, 'PAYMENT_IN_PROGRESS', 'A different payment attempt already exists for this order.');
  }

  const { deliveryFee } = calculateOrderDeliveryFee(order);
  const paymentId = getPaymentIdempotencyKey(order.id, input.idempotencyKey);
  const ref = paymentDoc(paymentId);
  const existing = await ref.get();
  if (existing.exists) {
    const payment = serializePayment(existing.id, existing.data()!);
    if (payment.buyerId !== buyerId || payment.orderId !== order.id) {
      throw new HttpError(403, 'FORBIDDEN', 'Payment idempotency key belongs to another payment.');
    }
    return {
      payment,
      order,
      gateway: {
        provider: payment.provider,
        mode: 'test_double',
        reference: payment.gatewayReference,
        callbackPath: PAYMENT_CALLBACK_PATH,
      },
    };
  }

  const now = new Date().toISOString();
  const payment: PaymentRecord = {
    id: paymentId,
    orderId: order.id,
    buyerId: order.buyerId,
    sellerIds: [...order.sellerIds],
    provider: input.provider,
    status: 'initiated',
    amount: roundMoney(order.totalAmount),
    deliveryFee,
    totalCharge: roundMoney(order.totalAmount + deliveryFee),
    currency: 'BDT',
    idempotencyKey: input.idempotencyKey,
    gatewayReference: createGatewayReference(input.provider, order.id, input.idempotencyKey),
    createdAt: now,
    updatedAt: now,
  };

  const byOrderRef = paymentByOrderRef(order.id);
  await firestore.runTransaction(async (transaction) => {
    const again = await transaction.get(ref);
    if (again.exists) return;
    const orderPointer = await transaction.get(byOrderRef);
    if (orderPointer.exists) {
      throw new HttpError(409, 'PAYMENT_IN_PROGRESS', 'A payment already exists for this order.');
    }
    const latestOrderSnap = await transaction.get(orderRef);
    if (!latestOrderSnap.exists) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Order not found.');
    const latestOrder = serializeOrder(latestOrderSnap.data());
    if (latestOrder.status !== 'accepted') {
      throw new HttpError(409, 'ORDER_NOT_PAYABLE', 'Only accepted orders can start payment.');
    }
    transaction.set(ref, payment);
    transaction.set(byOrderRef, {
      orderId: order.id,
      paymentId,
      buyerId,
      createdAt: now,
      updatedAt: now,
    });
  });

  const stored = (await getPayment(paymentId)) ?? payment;
  return {
    payment: stored,
    order,
    gateway: {
      provider: stored.provider,
      mode: 'test_double',
      reference: stored.gatewayReference,
      callbackPath: PAYMENT_CALLBACK_PATH,
    },
  };
}

async function markPaymentFailed(
  paymentId: string,
  reason: string,
): Promise<PaymentRecord | null> {
  const ref = paymentDoc(paymentId);
  const snapshot = await ref.get();
  if (!snapshot.exists) return null;
  const payment = serializePayment(snapshot.id, snapshot.data()!);
  if (payment.status === 'verified' || payment.status === 'refunded') return payment;
  await ref.update({ status: 'failed', failedReason: reason, updatedAt: new Date().toISOString() });
  return (await getPayment(paymentId)) ?? { ...payment, status: 'failed', failedReason: reason };
}

export async function confirmTestPayment(buyerId: string, paymentId: string): Promise<PaymentCallbackResponse> {
  const payment = await getPayment(paymentId);
  if (!payment) throw new HttpError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
  assertBuyerOwnsOrder({ buyerId: payment.buyerId } as Order, buyerId);
  if (payment.provider !== 'bkash' && payment.provider !== 'nagad') {
    throw new HttpError(400, 'INVALID_PROVIDER', 'Unsupported provider.');
  }
  const token = computeCallbackVerificationToken({
    provider: payment.provider,
    orderId: payment.orderId,
    gatewayReference: payment.gatewayReference,
    providerPaymentId: payment.providerPaymentId ?? `test_${payment.gatewayReference}`,
    idempotencyKey: payment.idempotencyKey,
  });
  return handlePaymentCallback({
    provider: payment.provider,
    gatewayReference: payment.gatewayReference,
    providerPaymentId: payment.providerPaymentId ?? `test_${payment.gatewayReference}`,
    idempotencyKey: payment.idempotencyKey,
    verificationToken: token,
  });
}

export async function handlePaymentCallback(input: PaymentCallbackInput): Promise<PaymentCallbackResponse> {
  const { firestore } = getFirebaseAdmin();
  const lookup = await paymentsCollection()
    .where('gatewayReference', '==', input.gatewayReference)
    .limit(1)
    .get();
  if (lookup.empty) {
    throw new HttpError(404, 'PAYMENT_NOT_FOUND', 'Payment not found for callback reference.');
  }

  const current = serializePayment(lookup.docs[0].id, lookup.docs[0].data());
  try {
    verifyCallbackSignature(current, input);
  } catch (error) {
    await markPaymentFailed(current.id, 'callback_verification_failed');
    throw error;
  }

  if (current.status === 'verified') {
    const order = await getOrder(current.orderId);
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Order not found.');
    return { payment: current, order, deliveryJobCreated: false, idempotent: true };
  }
  if (current.status === 'refunded') {
    throw new HttpError(409, 'PAYMENT_ALREADY_REFUNDED', 'Refunded payments cannot be verified again.');
  }

  // Verify order can transition to paid before mutating.
  const currentOrder = await getOrder(current.orderId);
  if (!currentOrder) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  if (currentOrder.status !== 'paid') {
    assertAllowedOrderTransition('system', currentOrder.status, 'paid');
  }

  const eventRef = callbackEventRef(input.provider, input.gatewayReference);
  const paymentRef = paymentDoc(current.id);
  const orderRef = ordersCollection().doc(current.orderId);

  const result = await firestore.runTransaction(async (transaction) => {
    const [eventSnap, paymentSnap, orderSnap] = await Promise.all([
      transaction.get(eventRef),
      transaction.get(paymentRef),
      transaction.get(orderRef),
    ]);

    if (!paymentSnap.exists) throw new HttpError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
    if (!orderSnap.exists) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Order not found.');

    const payment = serializePayment(paymentSnap.id, paymentSnap.data()!);
    const order = serializeOrder(orderSnap.data());

    if (eventSnap.exists || payment.status === 'verified') {
      return { payment, order, deliveryJobCreated: false, idempotent: true };
    }
    if (payment.status === 'refunded') {
      throw new HttpError(409, 'PAYMENT_ALREADY_REFUNDED', 'Refunded payments cannot be verified again.');
    }

    verifyCallbackSignature(payment, input);

    // Only transition accepted -> paid. Never trust a client status.
    assertAllowedOrderTransition('system', order.status, 'paid');

    const nowIso = new Date().toISOString();
    const now = FieldValue.serverTimestamp();
    const { deliveryFee } = calculateOrderDeliveryFee(order);
    const totalCharge = roundMoney(order.totalAmount + deliveryFee);

    if (roundMoney(payment.totalCharge) !== roundMoney(totalCharge)) {
      throw new HttpError(409, 'PAYMENT_AMOUNT_MISMATCH', 'Payment amount no longer matches the order total.');
    }

    const statusEvent = createStatusEvent({
      from: order.status,
      to: 'paid' as OrderStatus,
      actorId: 'payment-system',
      actorRole: 'system',
      at: nowIso,
      reason: `Payment verified via ${payment.provider} callback`,
    });

    transaction.update(paymentRef, {
      status: 'verified' satisfies PaymentStatus,
      providerPaymentId: input.providerPaymentId,
      verificationSource: 'callback',
      verifiedAt: nowIso,
      failedReason: FieldValue.delete(),
      updatedAt: now,
    });

    transaction.update(orderRef, {
      status: 'paid' satisfies OrderStatus,
      deliveryFee,
      totalCharge,
      paymentId: payment.id,
      paymentProvider: payment.provider,
      paymentStatus: 'verified',
      paidAt: nowIso,
      statusHistory: FieldValue.arrayUnion(statusEvent),
      updatedAt: now,
    });
    transaction.set(orderRef.collection('statusHistory').doc(statusEvent.id), statusEvent);

    transaction.set(eventRef, {
      id: eventRef.id,
      provider: input.provider,
      gatewayReference: input.gatewayReference,
      paymentId: payment.id,
      orderId: order.id,
      processedAt: nowIso,
      createdAt: now,
      updatedAt: now,
    });

    return {
      payment: {
        ...payment,
        status: 'verified' as const,
        providerPaymentId: input.providerPaymentId,
        verificationSource: 'callback' as const,
        verifiedAt: nowIso,
        updatedAt: nowIso,
      },
      order: {
        ...order,
        status: 'paid' as const,
        deliveryFee,
        statusHistory: [...order.statusHistory, statusEvent],
        updatedAt: nowIso,
      },
      deliveryJobCreated: false,
      idempotent: false,
    };
  });

  if (!result.idempotent) {
    // Delivery job is created only after the paid transition commits.
    const refreshedOrder = await getOrder(current.orderId);
    if (refreshedOrder?.status === 'paid') {
      try {
        await createDeliveryJobForOrder(refreshedOrder);
        result.deliveryJobCreated = true;
      } catch (error) {
        // A concurrent retry may have created the job after commit; treat as idempotent.
        if (!(error instanceof HttpError) || error.code !== 'JOB_EXISTS') {
          console.error('[payments] delivery job creation failed after paid transition', error);
          throw error;
        }
      }

      await recomputeFarmerReputationsForOrder(refreshedOrder).catch(() => undefined);
      // No dedicated payment notification type exists in the locked Phase 10 enum;
      // avoid sending a misleading "order accepted" notification on payment.
    }
  }

  const finalOrder = (await getOrder(current.orderId)) ?? result.order;
  const finalPayment = (await getPayment(current.id)) ?? result.payment;
  return { payment: finalPayment, order: finalOrder, deliveryJobCreated: result.deliveryJobCreated, idempotent: result.idempotent };
}

export async function listPaymentHistory(
  uid: string,
  role: string,
  query: PaymentHistoryQuery,
): Promise<PaymentHistoryResponse> {
  let q = paymentsCollection() as FirebaseFirestore.Query<DocumentData>;
  if (role === 'buyer') q = q.where('buyerId', '==', uid);
  else if (role === 'farmer') q = q.where('sellerIds', 'array-contains', uid);
  else if (role !== 'admin') {
    throw new HttpError(403, 'FORBIDDEN', 'Role cannot read payments.');
  }

  const snapshot = await q.get();
  const items = snapshot.docs
    .map((doc) => serializePayment(doc.id, doc.data()))
    .filter((payment) => (query.status ? payment.status === query.status : true))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return {
    items: items.slice(query.offset, query.offset + query.limit),
    total: items.length,
    limit: query.limit,
    offset: query.offset,
  };
}

export async function getPaymentForUser(
  uid: string,
  role: string,
  paymentId: string,
): Promise<PaymentRecord> {
  const payment = await getPayment(paymentId);
  if (!payment) throw new HttpError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
  assertVisiblePayment(payment, uid, role);
  return payment;
}

export async function refundPaidPayment(
  actorId: string,
  role: 'buyer' | 'admin',
  paymentId: string,
  input: RefundPaymentInput,
): Promise<RefundPaymentResponse> {
  const { firestore } = getFirebaseAdmin();
  const paymentRef = paymentDoc(paymentId);

  const result = await firestore.runTransaction(async (transaction) => {
    const paymentSnap = await transaction.get(paymentRef);
    if (!paymentSnap.exists) throw new HttpError(404, 'PAYMENT_NOT_FOUND', 'Payment not found.');
    const payment = serializePayment(paymentSnap.id, paymentSnap.data()!);

    if (role === 'buyer') assertBuyerOwnsOrder({ buyerId: payment.buyerId } as Order, actorId);
    if (role !== 'buyer' && role !== 'admin') {
      throw new HttpError(403, 'FORBIDDEN', 'Only buyers or admins can refund payments.');
    }

    const orderRef = ordersCollection().doc(payment.orderId);
    const orderSnap = await transaction.get(orderRef);
    if (!orderSnap.exists) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Order not found.');
    const order = serializeOrder(orderSnap.data());

    if (payment.status === 'refunded' || order.status === 'cancelled') {
      return {
        payment: { ...payment, status: 'refunded' as const, refundReason: payment.refundReason ?? input.reason },
        order,
        idempotent: true,
      };
    }
    if (payment.status !== 'verified' || order.status !== 'paid') {
      throw new HttpError(409, 'PAYMENT_NOT_REFUNDABLE', 'Only verified paid orders can be refunded/cancelled here.');
    }

    assertAllowedOrderTransition(role, order.status, 'cancelled');

    const nowIso = new Date().toISOString();
    const now = FieldValue.serverTimestamp();
    const shouldRestore =
      order.status === 'paid' && order.stockRestored !== true && order.stockAdjusted !== false;

    // Restore stock atomically when refunding a paid order (accepted had reduced stock).
    if (shouldRestore) {
      const quantities = new Map<string, { quantity: number; sellerId: string }>();
      for (const item of order.items) {
        const current = quantities.get(item.productId);
        quantities.set(item.productId, {
          sellerId: item.sellerId,
          quantity: (current?.quantity ?? 0) + item.quantity,
        });
      }
      const productSnapshots = new Map<string, FirebaseFirestore.DocumentSnapshot>();
      for (const [productId, entry] of quantities) {
        const productSnapshot = await transaction.get(firestore.collection('products').doc(productId));
        if (!productSnapshot.exists || productSnapshot.get('sellerId') !== entry.sellerId) {
          throw new HttpError(409, 'PRODUCT_UNAVAILABLE', 'Stock cannot be restored for this order.');
        }
        productSnapshots.set(productId, productSnapshot);
      }
      const emergencySnapshots = new Map<string, FirebaseFirestore.DocumentSnapshot>();
      for (const item of order.items) {
        if (!item.emergencyListingId) continue;
        emergencySnapshots.set(item.emergencyListingId, await transaction.get(firestore.collection('emergencyListings').doc(item.emergencyListingId)));
      }
      for (const [productId, entry] of quantities) {
        const productSnapshot = productSnapshots.get(productId)!;
        const previousQuantity = Number(productSnapshot.get('stock'));
        if (!Number.isFinite(previousQuantity) || previousQuantity < 0) {
          throw new HttpError(409, 'INVALID_STOCK', 'Product stock is invalid.');
        }
        const newQuantity = previousQuantity + entry.quantity;
        const previousStatus = productSnapshot.get('status');
        const productRef = firestore.collection('products').doc(productId);
        transaction.update(productRef, {
          stock: newQuantity,
          status: previousStatus === 'out_of_stock' ? 'active' : previousStatus,
          updatedAt: now,
        });
        const historyRef = productRef.collection('stockHistory').doc();
        transaction.set(historyRef, {
          id: historyRef.id,
          productId,
          sellerId: entry.sellerId,
          actorId,
          previousQuantity,
          newQuantity,
          reason: `Order ${order.id} refunded`,
          createdAt: now,
          updatedAt: now,
        });
      }
      for (const item of order.items) {
        if (!item.emergencyListingId) continue;
        const listingSnap = emergencySnapshots.get(item.emergencyListingId);
        if (!listingSnap?.exists) continue;
        const soldQty = Number(listingSnap.get('soldQty') ?? 0);
        const availableQty = Number(listingSnap.get('availableQty') ?? 0);
        const nextSold = Math.max(0, soldQty - item.quantity);
        const expiresAt = listingSnap.get('expiresAt');
        const stillValid = typeof expiresAt === 'string' && new Date(expiresAt).getTime() > Date.now();
        const previousStatus = listingSnap.get('status');
        const status =
          previousStatus === 'sold_out' && nextSold < availableQty
            ? (stillValid ? 'active' : 'expired')
            : previousStatus;
        transaction.update(firestore.collection('emergencyListings').doc(item.emergencyListingId), { soldQty: nextSold, status, updatedAt: now });
      }
    }

    const event = createStatusEvent({
      from: order.status,
      to: 'cancelled',
      actorId,
      actorRole: role,
      at: nowIso,
      reason: input.reason,
      stockAdjusted: shouldRestore,
    });

    transaction.update(paymentRef, {
      status: 'refunded' satisfies PaymentStatus,
      refundReason: input.reason,
      refundedAt: nowIso,
      updatedAt: now,
    });

    transaction.update(orderRef, {
      status: 'cancelled' satisfies OrderStatus,
      cancelledBy: actorId,
      cancelledAt: nowIso,
      cancellationReason: input.reason,
      paymentStatus: 'refunded',
      stockRestored: shouldRestore ? true : (order.stockRestored ?? false),
      statusHistory: FieldValue.arrayUnion(event),
      updatedAt: now,
    });
    transaction.set(orderRef.collection('statusHistory').doc(event.id), event);

    return {
      payment: { ...payment, status: 'refunded' as const, refundReason: input.reason, refundedAt: nowIso, updatedAt: nowIso },
      order: { ...order, status: 'cancelled' as const, cancellationReason: input.reason, statusHistory: [...order.statusHistory, event], updatedAt: nowIso },
      idempotent: false,
    };
  });

  if (!result.idempotent) {
    await notifyUser(result.order.buyerId, 'order_cancelled', { orderId: result.order.id }, {
      orderId: result.order.id,
      url: `/buyer/orders/${result.order.id}`,
    }).catch(() => undefined);
    for (const sellerId of result.order.sellerIds) {
      await notifyUser(sellerId, 'order_cancelled', { orderId: result.order.id }, {
        orderId: result.order.id,
        url: `/farmer/orders/${result.order.id}`,
      }).catch(() => undefined);
    }
  }

  const finalOrder = (await getOrder(result.payment.orderId)) ?? result.order;
  const finalPayment = (await getPayment(result.payment.id)) ?? result.payment;
  return { payment: finalPayment, order: finalOrder, idempotent: result.idempotent };
}
