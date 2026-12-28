import type { z } from 'zod';

import { assertApiConfigured, api, toApiError } from '@/services/api';

import {
  adminAnalyticsSchema,
  adminAuditListSchema,
  adminCommissionListSchema,
  adminMaintenanceResultSchema,
  adminOrderListSchema,
  adminOrderSchema,
  adminOverviewSchema,
  adminPaymentListSchema,
  adminProductListSchema,
  adminReportListSchema,
  adminUserListSchema,
  reportSchema,
  userSchema,
} from './schema';
import type {
  AdminAnalytics,
  AdminAuditLog,
  AdminCommissionList,
  AdminMaintenanceResult,
  AdminOrder,
  AdminOverview,
  AdminPaymentList,
  AdminProduct,
  AdminUser,
  ListResult,
  Report,
} from './schema';

export type AdminListParams = { limit?: number; offset?: number };
export type AdminUserParams = AdminListParams & {
  role?: 'farmer' | 'buyer' | 'transporter' | 'admin';
  verified?: boolean;
  search?: string;
};
export type AdminProductParams = AdminListParams & {
  status?: string;
  moderation?: 'pending' | 'approved' | 'hidden' | 'rejected';
  search?: string;
};
export type AdminReportParams = AdminListParams & {
  status?: 'open' | 'in_review' | 'resolved' | 'dismissed';
};
export type AdminPaymentParams = AdminListParams & {
  status?: 'initiated' | 'verification_pending' | 'verified' | 'failed' | 'refunded';
};
export type ReportDraft = {
  targetType: 'product' | 'order' | 'user' | 'delivery' | 'other';
  targetId?: string;
  reason: 'fraud' | 'quality' | 'safety' | 'delivery' | 'other';
  details: string;
};

function cleanParams(params: Record<string, string | number | boolean | undefined>) {
  return Object.fromEntries(
    Object.entries(params)
      .filter(([, value]) => value !== undefined && value !== '')
      .map(([key, value]) => [key, typeof value === 'boolean' ? String(value) : value]),
  ) as Record<string, string | number>;
}

function parseResponse<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) throw { code: 'INVALID_RESPONSE' };
  return result.data;
}

async function request<T>(
  schema: z.ZodType<T>,
  method: 'get' | 'patch' | 'post',
  path: string,
  options?: { params?: Record<string, string | number>; body?: unknown },
): Promise<T> {
  assertApiConfigured();
  try {
    const { data } = await api.request<T>({
      method,
      url: path,
      ...(options?.params ? { params: options.params } : {}),
      ...(options?.body ? { data: options.body } : {}),
    });
    return parseResponse(schema, data);
  } catch (error) {
    throw toApiError(error);
  }
}

export function getAdminOverview(): Promise<AdminOverview> {
  return request(adminOverviewSchema, 'get', '/api/admin/overview');
}

export function listAdminUsers(params: AdminUserParams): Promise<ListResult<AdminUser>> {
  return request(adminUserListSchema, 'get', '/api/admin/users', { params: cleanParams(params) });
}

export function setUserVerification(uid: string, isVerified: boolean): Promise<AdminUser> {
  return request(userSchema, 'patch', `/api/admin/users/${uid}/verification`, {
    body: { isVerified },
  });
}

export function listAdminProducts(params: AdminProductParams): Promise<ListResult<AdminProduct>> {
  return request(adminProductListSchema, 'get', '/api/admin/products', {
    params: cleanParams(params),
  });
}

export function moderateProduct(
  productId: string,
  status: 'pending' | 'approved' | 'hidden' | 'rejected',
  reason?: string,
): Promise<AdminProduct> {
  return request(adminProductListSchema.shape.items.element, 'patch', `/api/admin/products/${productId}/moderation`, {
    body: { status, ...(reason ? { reason } : {}) },
  });
}

export function listAdminReports(params: AdminReportParams): Promise<ListResult<Report>> {
  return request(adminReportListSchema, 'get', '/api/admin/reports', { params: cleanParams(params) });
}

export function updateReportStatus(
  reportId: string,
  status: 'in_review' | 'resolved' | 'dismissed',
  resolutionNote?: string,
): Promise<Report> {
  return request(reportSchema, 'patch', `/api/admin/reports/${reportId}`, {
    body: { status, ...(resolutionNote ? { resolutionNote } : {}) },
  });
}

export function listAdminOrders(params: AdminListParams): Promise<ListResult<AdminOrder>> {
  return request(adminOrderListSchema, 'get', '/api/admin/orders', { params: cleanParams(params) });
}

export function getAdminOrder(orderId: string): Promise<AdminOrder> {
  return request(adminOrderSchema, 'get', `/api/admin/orders/${orderId}`);
}

export function getAdminAnalytics(): Promise<AdminAnalytics> {
  return request(adminAnalyticsSchema, 'get', '/api/admin/analytics');
}

export function listAdminAuditLogs(params: AdminListParams): Promise<ListResult<AdminAuditLog>> {
  return request(adminAuditListSchema, 'get', '/api/admin/audit', { params: cleanParams(params) });
}

export function listAdminPayments(params: AdminPaymentParams): Promise<AdminPaymentList> {
  return request(adminPaymentListSchema, 'get', '/api/admin/payments', {
    params: cleanParams(params),
  });
}

export function listAdminCommissions(params: AdminListParams): Promise<AdminCommissionList> {
  return request(adminCommissionListSchema, 'get', '/api/admin/commissions', {
    params: cleanParams(params),
  });
}

export function recomputeAdminReputations(): Promise<AdminMaintenanceResult> {
  return request(adminMaintenanceResultSchema, 'post', '/api/admin/reputation/recompute', {
    body: {},
  });
}

export function evaluateAdminGroupPurchases(): Promise<AdminMaintenanceResult> {
  return request(adminMaintenanceResultSchema, 'post', '/api/admin/group-purchases/evaluate', {
    body: {},
  });
}

export function submitReport(draft: ReportDraft): Promise<Report> {
  return request(reportSchema, 'post', '/api/reports', { body: draft });
}
