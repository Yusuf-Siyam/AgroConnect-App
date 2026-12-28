import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';

import { getFirebaseAdmin } from '../config/firebase';
import { HttpError } from '../middleware/error';
import type {
  AdminAnalyticsSummary,
  AdminOverview,
  AdminProduct,
  AdminUser,
  ModerationStatus,
  ProductModeration,
} from '../types/admin';
import type { AnalyticsPeriod } from '../types/analytics';
import type { Role } from '../types/auth';
import type { EarningsRecord } from '../types/delivery';
import type { OrderListResponse } from '../types/order';
import { ORDER_STATUSES, type OrderStatus } from '../types/order';
import type { PaymentRecord } from '../types/payments';
import type {
  AdminAuditQuery,
  AdminProductQuery,
  AdminUserQuery,
  ProductModerationInput,
} from '../validators/admin';
import type { OrderQuery } from '../validators/order';
import type { PaymentHistoryQuery } from '../validators/payments';
import { writeAdminAudit } from './adminAudit';
import { parseStoredEarnings } from './delivery';
import { getOrder, serializeOrder } from './order';
import { parseStoredPayment } from './payments';
import { parseStoredProduct } from './product';
import { reportStatusCounts, countOpenReports } from './reports';
import { parseStoredProfile } from './userProfile';

const DAY_MS = 24 * 60 * 60 * 1000;

const storedModerationSchema = z.object({
  productId: z.string().min(1),
  status: z.enum(['pending', 'approved', 'hidden', 'rejected']),
  reason: z.string().optional(),
  moderatorId: z.string().optional(),
  createdAt: z.unknown(),
  updatedAt: z.unknown(),
});

type TimestampLike = { toDate?: () => Date };

function toIsoString(value: unknown): string {
  if (typeof value === 'string' && value.trim()) return value;
  if (value && typeof value === 'object') {
    const timestamp = value as TimestampLike;
    if (typeof timestamp.toDate === 'function') return timestamp.toDate().toISOString();
  }
  return new Date(0).toISOString();
}

function pendingModeration(productId: string): ProductModeration {
  return {
    productId,
    status: 'pending' as ModerationStatus,
    createdAt: new Date(0).toISOString(),
    updatedAt: new Date(0).toISOString(),
  };
}

function serializeModeration(data: unknown): ProductModeration {
  const moderation = storedModerationSchema.parse(data);
  return {
    productId: moderation.productId,
    status: moderation.status,
    reason: moderation.reason,
    moderatorId: moderation.moderatorId,
    createdAt: toIsoString(moderation.createdAt),
    updatedAt: toIsoString(moderation.updatedAt),
  };
}

function usersCollection() {
  const { firestore } = getFirebaseAdmin();
  return firestore.collection('users');
}

function productsCollection() {
  const { firestore } = getFirebaseAdmin();
  return firestore.collection('products');
}

function moderationsCollection() {
  const { firestore } = getFirebaseAdmin();
  return firestore.collection('productModerations');
}

function ordersCollection() {
  const { firestore } = getFirebaseAdmin();
  return firestore.collection('orders');
}

function paymentsCollection() {
  const { firestore } = getFirebaseAdmin();
  return firestore.collection('payments');
}

function earningsCollection() {
  const { firestore } = getFirebaseAdmin();
  return firestore.collection('earnings');
}

function serializeAdminUser(data: unknown): AdminUser {
  const profile = parseStoredProfile(data);
  return {
    uid: profile.uid,
    displayName: profile.displayName,
    ...(profile.district ? { district: profile.district } : {}),
    role: profile.role,
    isVerified: profile.isVerified,
    ...(profile.createdAt ? { createdAt: profile.createdAt } : {}),
  };
}

export async function listAdminUsers(query: AdminUserQuery): Promise<{
  items: AdminUser[];
  total: number;
  limit: number;
  offset: number;
}> {
  // One unfiltered collection read; filters and ordering are applied in memory.
  const snapshot = await usersCollection().get();
  const needle = query.search?.toLocaleLowerCase();
  const users = snapshot.docs
    .map((document) => serializeAdminUser(document.data()))
    .filter((user) => (query.role ? user.role === query.role : true))
    .filter((user) => (query.verified === undefined ? true : user.isVerified === query.verified))
    .filter((user) => {
      if (!needle) return true;
      return [user.displayName, user.district, user.uid]
        .filter(Boolean)
        .join(' ')
        .toLocaleLowerCase()
        .includes(needle);
    })
    .sort((left, right) => (right.createdAt ?? '').localeCompare(left.createdAt ?? ''));

  return {
    items: users.slice(query.offset, query.offset + query.limit),
    total: users.length,
    limit: query.limit,
    offset: query.offset,
  };
}

export async function setUserVerification(
  uid: string,
  isVerified: boolean,
  actorId: string,
): Promise<AdminUser> {
  const { firestore } = getFirebaseAdmin();
  const reference = usersCollection().doc(uid);

  await firestore.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(reference);
    if (!snapshot.exists) {
      throw new HttpError(404, 'USER_NOT_FOUND', 'User profile not found.');
    }
    const profile = parseStoredProfile(snapshot.data());
    if (profile.role === 'admin' && !isVerified) {
      throw new HttpError(400, 'ADMIN_VERIFICATION_REQUIRED', 'Admin accounts must stay verified.');
    }
    if (uid === actorId && !isVerified) {
      throw new HttpError(400, 'SELF_VERIFICATION_CHANGE', 'You cannot unverify your own account.');
    }

    transaction.update(reference, {
      isVerified,
      updatedAt: FieldValue.serverTimestamp(),
    });
    writeAdminAudit(transaction, {
      action: isVerified ? 'user.verify' : 'user.unverify',
      targetType: 'user',
      targetId: uid,
      actorId,
    });
  });

  return serializeAdminUser((await reference.get()).data());
}

async function moderationMap(): Promise<Map<string, ProductModeration>> {
  const snapshot = await moderationsCollection().get();
  const entries = snapshot.docs.map((document) => serializeModeration(document.data()));
  return new Map(entries.map((moderation) => [moderation.productId, moderation]));
}

async function adminProductFrom(
  productId: string,
  moderation: ProductModeration,
): Promise<AdminProduct | null> {
  const product = await productsCollection().doc(productId).get();
  if (!product.exists || product.get('deleted') === true) return null;
  const parsed = parseStoredProduct(product.data());
  return {
    productId: parsed.id,
    sellerId: parsed.sellerId,
    name: parsed.name.en || parsed.name.bn,
    category: parsed.category,
    price: parsed.price,
    stock: parsed.stock,
    status: parsed.status,
    moderation,
    createdAt: parsed.createdAt,
  };
}

export async function listAdminProducts(query: AdminProductQuery): Promise<{
  items: AdminProduct[];
  total: number;
  limit: number;
  offset: number;
}> {
  // One unfiltered product read plus one unfiltered moderation read. No compound index.
  const [snapshot, moderationById] = await Promise.all([productsCollection().get(), moderationMap()]);
  const needle = query.search?.toLocaleLowerCase();
  const products = snapshot.docs
    .map((document) => parseStoredProduct(document.data()))
    .filter((product) => !product.deleted)
    .filter((product) => (query.status ? product.status === query.status : true))
    .filter((product) => {
      if (!needle) return true;
      return [product.name.en, product.name.bn, product.category, product.sellerId]
        .join(' ')
        .toLocaleLowerCase()
        .includes(needle);
    })
    .map((product) => ({
      product,
      moderation: moderationById.get(product.id) ?? pendingModeration(product.id),
    }))
    .filter((entry) => (query.moderation ? entry.moderation.status === query.moderation : true))
    .sort((left, right) => right.product.createdAt.localeCompare(left.product.createdAt));

  const items = await Promise.all(
    products.slice(query.offset, query.offset + query.limit).map((entry) =>
      adminProductFrom(entry.product.id, entry.moderation),
    ),
  );

  return {
    items: items.filter((item): item is AdminProduct => item !== null),
    total: products.length,
    limit: query.limit,
    offset: query.offset,
  };
}

export async function moderateProduct(
  productId: string,
  input: ProductModerationInput,
  actorId: string,
): Promise<AdminProduct> {
  const { firestore } = getFirebaseAdmin();
  const productRef = productsCollection().doc(productId);
  const moderationRef = moderationsCollection().doc(productId);

  await firestore.runTransaction(async (transaction) => {
    const [productSnapshot, moderationSnapshot] = await Promise.all([
      transaction.get(productRef),
      transaction.get(moderationRef),
    ]);
    if (!productSnapshot.exists) {
      throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
    }

    const existing = moderationSnapshot.exists ? storedModerationSchema.parse(moderationSnapshot.data()) : undefined;
    transaction.set(moderationRef, {
      productId,
      status: input.status,
      reason: input.reason ?? null,
      moderatorId: actorId,
      createdAt: existing?.createdAt ?? FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
    writeAdminAudit(transaction, {
      action: `product.moderation.${input.status}`,
      targetType: 'product',
      targetId: productId,
      actorId,
      details: input.reason,
    });
  });

  const moderation = serializeModeration((await moderationRef.get()).data());
  const item = await adminProductFrom(productId, moderation);
  if (!item) throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
  return item;
}

export async function listAdminOrders(query: OrderQuery): Promise<OrderListResponse> {
  // Single unfiltered collection read; status/sort/pagination are bounded in memory.
  const snapshot = await ordersCollection().get();
  const orders = snapshot.docs
    .map((document) => serializeOrder(document.data()))
    .filter((order) => (query.status ? order.status === query.status : true))
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));

  return {
    items: orders.slice(query.offset, query.offset + query.limit),
    total: orders.length,
    limit: query.limit,
    offset: query.offset,
  };
}

export async function getAdminOrder(orderId: string) {
  const order = await getOrder(orderId);
  if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  return order;
}

function emptyStatusCounts(): Record<OrderStatus, number> {
  return ORDER_STATUSES.reduce<Record<OrderStatus, number>>(
    (counts, status) => ({ ...counts, [status]: 0 }),
    {} as Record<OrderStatus, number>,
  );
}

export async function getAdminAnalytics(): Promise<AdminAnalyticsSummary> {
  const [userSnapshot, productSnapshot, orderSnapshot, paymentSnapshot, moderation, reports] =
    await Promise.all([
      usersCollection().get(),
      productsCollection().get(),
      ordersCollection().get(),
      paymentsCollection().get(),
      moderationMap(),
      reportStatusCounts(),
    ]);

  const byRole: Record<Role, number> = { farmer: 0, buyer: 0, transporter: 0, admin: 0 };
  let verified = 0;
  for (const document of userSnapshot.docs) {
    const user = parseStoredProfile(document.data());
    byRole[user.role] += 1;
    if (user.isVerified) verified += 1;
  }

  const products = productSnapshot.docs
    .map((document) => parseStoredProduct(document.data()))
    .filter((product) => !product.deleted);
  const productCounts = {
    total: products.length,
    active: products.filter((product) => product.status === 'active').length,
    draft: products.filter((product) => product.status === 'draft').length,
    hidden: products.filter(
      (product) => moderation.get(product.id)?.status === 'hidden',
    ).length,
    rejected: products.filter(
      (product) => moderation.get(product.id)?.status === 'rejected',
    ).length,
  };

  const orders = orderSnapshot.docs.map((document) => serializeOrder(document.data()));
  const statusCounts = emptyStatusCounts();
  for (const order of orders) statusCounts[order.status] += 1;
  const orderIds = new Set(orders.map((order) => order.id));

  const paidAmountByOrder = new Map<string, number>();
  for (const document of paymentSnapshot.docs) {
    const payment = parseStoredPayment(document.id, document.data());
    if (!payment || !orderIds.has(payment.orderId)) continue;
    if (payment.status !== 'verified') continue;
    paidAmountByOrder.set(
      payment.orderId,
      (paidAmountByOrder.get(payment.orderId) ?? 0) + payment.amount,
    );
  }
  const revenue = [...paidAmountByOrder.values()].reduce((total, amount) => total + amount, 0);

  const now = Date.now();
  const period = (days: number): AnalyticsPeriod => {
    const cutoff = now - days * DAY_MS;
    const inWindow = orders.filter((order) => new Date(order.createdAt).getTime() >= cutoff);
    return {
      orders: inWindow.length,
      revenue: inWindow.reduce((total, order) => total + (paidAmountByOrder.get(order.id) ?? 0), 0),
    };
  };

  return {
    users: { total: userSnapshot.size, verified, byRole },
    products: productCounts,
    orders: {
      total: orders.length,
      statusCounts,
      revenue,
      last7Days: period(7),
      last30Days: period(30),
    },
    reports,
    generatedAt: new Date(now).toISOString(),
  };
}

export async function getAdminOverview(): Promise<AdminOverview> {
  const [users, products, orders, openReports, moderation] = await Promise.all([
    usersCollection().get(),
    productsCollection().get(),
    ordersCollection().get(),
    countOpenReports(),
    moderationMap(),
  ]);
  const hiddenProducts = [...moderation.values()].filter(
    (entry) => entry.status === 'hidden' || entry.status === 'rejected',
  ).length;

  return {
    users: users.size,
    products: products.size,
    orders: orders.size,
    openReports,
    hiddenProducts,
    generatedAt: new Date().toISOString(),
  };
}

export type AdminPaymentsSummary = {
  totalCount: number;
  verifiedCount: number;
  verifiedAmount: number;
  refundedCount: number;
  refundedAmount: number;
  failedCount: number;
};

/** Single unfiltered payments read; status filter, sorting and pagination in memory. */
export async function listAdminPayments(query: PaymentHistoryQuery): Promise<{
  items: PaymentRecord[];
  total: number;
  limit: number;
  offset: number;
  summary: AdminPaymentsSummary;
}> {
  const snapshot = await paymentsCollection().get();
  const payments = snapshot.docs
    .map((document) => parseStoredPayment(document.id, document.data()))
    .filter((payment): payment is PaymentRecord => payment !== null)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));

  const summary: AdminPaymentsSummary = payments.reduce(
    (acc, payment) => {
      acc.totalCount += 1;
      if (payment.status === 'verified') {
        acc.verifiedCount += 1;
        acc.verifiedAmount += payment.totalCharge;
      } else if (payment.status === 'refunded') {
        acc.refundedCount += 1;
        acc.refundedAmount += payment.totalCharge;
      } else if (payment.status === 'failed') {
        acc.failedCount += 1;
      }
      return acc;
    },
    {
      totalCount: 0,
      verifiedCount: 0,
      verifiedAmount: 0,
      refundedCount: 0,
      refundedAmount: 0,
      failedCount: 0,
    },
  );

  const items = payments.filter((payment) =>
    query.status ? payment.status === query.status : true,
  );

  return {
    items: items.slice(query.offset, query.offset + query.limit),
    total: items.length,
    limit: query.limit,
    offset: query.offset,
    summary,
  };
}

export type AdminCommissionsTotals = {
  deliveryFee: number;
  commission: number;
  netAmount: number;
};

/** Single unfiltered earnings read; sorting and pagination stay bounded in memory. */
export async function listAdminCommissions(query: AdminAuditQuery): Promise<{
  items: EarningsRecord[];
  total: number;
  limit: number;
  offset: number;
  totals: AdminCommissionsTotals;
}> {
  const snapshot = await earningsCollection().get();
  const records = snapshot.docs
    .map((document) => parseStoredEarnings(document.id, document.data()))
    .filter((record): record is EarningsRecord => record !== null)
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));

  const totals = records.reduce<AdminCommissionsTotals>(
    (acc, record) => ({
      deliveryFee: acc.deliveryFee + record.deliveryFee,
      commission: acc.commission + record.commission,
      netAmount: acc.netAmount + record.netAmount,
    }),
    { deliveryFee: 0, commission: 0, netAmount: 0 },
  );

  return {
    items: records.slice(query.offset, query.offset + query.limit),
    total: records.length,
    limit: query.limit,
    offset: query.offset,
    totals,
  };
}
