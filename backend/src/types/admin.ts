import type { Role } from './auth';
import type { AnalyticsPeriod } from './analytics';
import type { OrderStatus } from './order';

export const MODERATION_STATUSES = ['pending', 'approved', 'hidden', 'rejected'] as const;
export type ModerationStatus = (typeof MODERATION_STATUSES)[number];

export type ProductModeration = {
  productId: string;
  status: ModerationStatus;
  reason?: string;
  moderatorId?: string;
  createdAt: string;
  updatedAt: string;
};

/** Admin-safe profile projection: contact details are never returned. */
export type AdminUser = {
  uid: string;
  displayName: string;
  district?: string;
  role: Role;
  isVerified: boolean;
  createdAt?: string;
};

export type AdminAuditLog = {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  actorId: string;
  details?: string;
  createdAt: string;
};

export type AdminProduct = {
  productId: string;
  sellerId: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  status: string;
  moderation: ProductModeration;
  createdAt: string;
};

export const REPORT_TYPES = ['product', 'order', 'user', 'delivery', 'other'] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

export const REPORT_REASONS = ['fraud', 'quality', 'safety', 'delivery', 'other'] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];

export const REPORT_STATUSES = ['open', 'in_review', 'resolved', 'dismissed'] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export type Report = {
  id: string;
  reporterId: string;
  reporterRole: Role;
  targetType: ReportType;
  targetId?: string;
  reason: ReportReason;
  details: string;
  status: ReportStatus;
  resolutionNote?: string;
  moderatorId?: string;
  createdAt: string;
  updatedAt: string;
};

export type AdminAnalyticsSummary = {
  users: {
    total: number;
    verified: number;
    byRole: Record<Role, number>;
  };
  products: {
    total: number;
    active: number;
    draft: number;
    hidden: number;
    rejected: number;
  };
  orders: {
    total: number;
    statusCounts: Record<OrderStatus, number>;
    revenue: number;
    last7Days: AnalyticsPeriod;
    last30Days: AnalyticsPeriod;
  };
  reports: Record<ReportStatus, number>;
  generatedAt: string;
};

export type AdminOverview = {
  users: number;
  products: number;
  orders: number;
  openReports: number;
  hiddenProducts: number;
  generatedAt: string;
};

export type ListResponse<T> = {
  items: T[];
  total: number;
  limit: number;
  offset: number;
};
