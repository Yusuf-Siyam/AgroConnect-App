import { z } from 'zod';

export const adminOverviewSchema = z
  .object({
    users: z.number().nonnegative(),
    products: z.number().nonnegative(),
    orders: z.number().nonnegative(),
    openReports: z.number().nonnegative(),
    hiddenProducts: z.number().nonnegative(),
    generatedAt: z.string(),
  })
  .strict();

export const userSchema = z
  .object({
    uid: z.string(),
    displayName: z.string(),
    district: z.string().optional(),
    role: z.enum(['farmer', 'buyer', 'transporter', 'admin']),
    isVerified: z.boolean(),
    createdAt: z.string().optional(),
  })
  .strict();

function listSchema<T extends z.ZodTypeAny>(item: T) {
  return z.object({ items: z.array(item), total: z.number(), limit: z.number(), offset: z.number() }).strict();
}

export const adminUserListSchema = listSchema(userSchema);
export const moderationSchema = z
  .object({
    productId: z.string(),
    status: z.enum(['pending', 'approved', 'hidden', 'rejected']),
    reason: z.string().optional(),
    moderatorId: z.string().optional(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .strict();

export const adminProductSchema = z
  .object({
    productId: z.string(),
    sellerId: z.string(),
    name: z.string(),
    category: z.string(),
    price: z.number(),
    stock: z.number(),
    status: z.string(),
    moderation: moderationSchema,
    createdAt: z.string(),
  })
  .strict();

export const adminProductListSchema = listSchema(adminProductSchema);

export const reportSchema = z
  .object({
    id: z.string(),
    reporterId: z.string(),
    reporterRole: z.enum(['farmer', 'buyer', 'transporter', 'admin']),
    targetType: z.enum(['product', 'order', 'user', 'delivery', 'other']),
    targetId: z.string().optional(),
    reason: z.enum(['fraud', 'quality', 'safety', 'delivery', 'other']),
    details: z.string(),
    status: z.enum(['open', 'in_review', 'resolved', 'dismissed']),
    resolutionNote: z.string().optional(),
    moderatorId: z.string().optional(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .strict();

export const adminReportListSchema = listSchema(reportSchema);

const orderItemSchema = z
  .object({
    productId: z.string(),
    sellerId: z.string(),
    name: z.object({ bn: z.string().optional(), en: z.string().optional() }).passthrough(),
    quantity: z.number(),
    unitPrice: z.number(),
    unit: z.string(),
  })
  .passthrough();

export const adminOrderSchema = z
  .object({
    id: z.string(),
    buyerId: z.string(),
    sellerIds: z.array(z.string()),
    transporterId: z.string().optional(),
    items: z.array(orderItemSchema),
    status: z.string(),
    totalAmount: z.number(),
    deliveryFee: z.number().nullable(),
    pickupAddress: z.unknown().optional(),
    deliveryAddress: z.unknown().optional(),
    rejectionReason: z.string().optional(),
    cancellationReason: z.string().optional(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .passthrough();

export const adminOrderListSchema = listSchema(adminOrderSchema);

const statusCountsSchema = z.record(z.string(), z.number());

export const adminAuditSchema = z
  .object({
    id: z.string(),
    action: z.string(),
    targetType: z.string(),
    targetId: z.string(),
    actorId: z.string(),
    details: z.string().optional(),
    createdAt: z.string(),
  })
  .strict();

export const adminAuditListSchema = listSchema(adminAuditSchema);

export const adminAnalyticsSchema = z
  .object({
    users: z.object({
      total: z.number(),
      verified: z.number(),
      byRole: z.object({
        farmer: z.number(),
        buyer: z.number(),
        transporter: z.number(),
        admin: z.number(),
      }),
    }),
    products: z.object({
      total: z.number(),
      active: z.number(),
      draft: z.number(),
      hidden: z.number(),
      rejected: z.number(),
    }),
    orders: z.object({
      total: z.number(),
      statusCounts: statusCountsSchema,
      revenue: z.number(),
      last7Days: z.object({ orders: z.number(), revenue: z.number() }),
      last30Days: z.object({ orders: z.number(), revenue: z.number() }),
    }),
    reports: z.object({
      open: z.number(),
      in_review: z.number(),
      resolved: z.number(),
      dismissed: z.number(),
    }),
    generatedAt: z.string(),
  })
  .strict();

export const adminPaymentSchema = z
  .object({
    id: z.string(),
    orderId: z.string(),
    buyerId: z.string(),
    sellerIds: z.array(z.string()),
    provider: z.enum(['bkash', 'nagad']),
    status: z.enum(['initiated', 'verification_pending', 'verified', 'failed', 'refunded']),
    amount: z.number(),
    deliveryFee: z.number(),
    totalCharge: z.number(),
    currency: z.literal('BDT'),
    gatewayReference: z.string(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .passthrough();

export const adminPaymentsSummarySchema = z
  .object({
    totalCount: z.number(),
    verifiedCount: z.number(),
    verifiedAmount: z.number(),
    refundedCount: z.number(),
    refundedAmount: z.number(),
    failedCount: z.number(),
  })
  .strict();

export const adminPaymentListSchema = z
  .object({
    items: z.array(adminPaymentSchema),
    total: z.number(),
    limit: z.number(),
    offset: z.number(),
    summary: adminPaymentsSummarySchema,
  })
  .strict();

export const adminCommissionSchema = z
  .object({
    id: z.string(),
    transporterId: z.string(),
    orderId: z.string(),
    jobId: z.string(),
    deliveryFee: z.number(),
    commission: z.number(),
    netAmount: z.number(),
    createdAt: z.string(),
    updatedAt: z.string(),
  })
  .passthrough();

export const adminCommissionTotalsSchema = z
  .object({
    deliveryFee: z.number(),
    commission: z.number(),
    netAmount: z.number(),
  })
  .strict();

export const adminCommissionListSchema = z
  .object({
    items: z.array(adminCommissionSchema),
    total: z.number(),
    limit: z.number(),
    offset: z.number(),
    totals: adminCommissionTotalsSchema,
  })
  .strict();

export const adminMaintenanceResultSchema = z
  .object({
    recomputed: z.number().optional(),
    evaluated: z.number().optional(),
    reputation: z.unknown().optional(),
  })
  .passthrough();

export type AdminOverview = z.infer<typeof adminOverviewSchema>;
export type AdminUser = z.infer<typeof userSchema>;
export type AdminProduct = z.infer<typeof adminProductSchema>;
export type Report = z.infer<typeof reportSchema>;
export type AdminOrder = z.infer<typeof adminOrderSchema>;
export type AdminAnalytics = z.infer<typeof adminAnalyticsSchema>;
export type AdminAuditLog = z.infer<typeof adminAuditSchema>;
export type AdminPayment = z.infer<typeof adminPaymentSchema>;
export type AdminPaymentsSummary = z.infer<typeof adminPaymentsSummarySchema>;
export type AdminPaymentList = z.infer<typeof adminPaymentListSchema>;
export type AdminCommission = z.infer<typeof adminCommissionSchema>;
export type AdminCommissionTotals = z.infer<typeof adminCommissionTotalsSchema>;
export type AdminCommissionList = z.infer<typeof adminCommissionListSchema>;
export type AdminMaintenanceResult = z.infer<typeof adminMaintenanceResultSchema>;
export type ListResult<T> = { items: T[]; total: number; limit: number; offset: number };
