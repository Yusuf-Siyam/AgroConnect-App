import { z } from 'zod';

import { ROLES } from '../types/auth';
import { PRODUCT_STATUSES } from '../types/product';
import {
  MODERATION_STATUSES,
  REPORT_REASONS,
  REPORT_STATUSES,
  REPORT_TYPES,
} from '../types/admin';

const idSchema = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const pagination = {
  limit: z.coerce.number().int().min(1).max(100).default(20),
  offset: z.coerce.number().int().min(0).default(0),
};

export const reputationRecomputeSchema = z
  .object({
    farmerId: idSchema.optional(),
  })
  .strict();

export type ReputationRecomputeInput = z.infer<typeof reputationRecomputeSchema>;

export const adminUserQuerySchema = z
  .object({
    role: z.enum(ROLES).optional(),
    verified: z
      .enum(['true', 'false'])
      .optional()
      .transform((value) => (value === undefined ? undefined : value === 'true')),
    search: z.string().trim().min(1).max(100).optional(),
    ...pagination,
  })
  .strict();

export const adminUserIdParamSchema = z.object({ uid: idSchema }).strict();

export const userVerificationSchema = z
  .object({
    isVerified: z.boolean(),
  })
  .strict();

export const adminProductQuerySchema = z
  .object({
    status: z.enum(PRODUCT_STATUSES).optional(),
    moderation: z.enum(MODERATION_STATUSES).optional(),
    search: z.string().trim().min(1).max(100).optional(),
    ...pagination,
  })
  .strict();

export const adminProductIdParamSchema = z.object({ productId: idSchema }).strict();

export const productModerationSchema = z
  .object({
    status: z.enum(MODERATION_STATUSES),
    reason: z.string().trim().min(3).max(300).optional(),
  })
  .strict()
  .refine((input) => input.status === 'approved' || Boolean(input.reason), {
    message: 'A reason is required when hiding or rejecting a product.',
    path: ['reason'],
  });

export const createReportSchema = z
  .object({
    targetType: z.enum(REPORT_TYPES),
    targetId: idSchema.optional(),
    reason: z.enum(REPORT_REASONS),
    details: z.string().trim().min(10).max(1000),
  })
  .strict()
  .refine((input) => input.targetType === 'other' || Boolean(input.targetId), {
    message: 'A target is required for this report type.',
    path: ['targetId'],
  });

export const adminReportQuerySchema = z
  .object({
    status: z.enum(REPORT_STATUSES).optional(),
    targetType: z.enum(REPORT_TYPES).optional(),
    ...pagination,
  })
  .strict();

export const adminReportIdParamSchema = z.object({ reportId: idSchema }).strict();

export const adminAuditQuerySchema = z
  .object({
    action: z.string().trim().min(1).max(120).optional(),
    actorId: idSchema.optional(),
    ...pagination,
  })
  .strict();

export const reportStatusSchema = z
  .object({
    status: z.enum(['in_review', 'resolved', 'dismissed'] as const),
    resolutionNote: z.string().trim().min(10).max(500).optional(),
  })
  .strict()
  .refine((input) => input.status !== 'in_review' || input.resolutionNote === undefined, {
    message: 'Do not add a resolution note when moving a report to review.',
    path: ['resolutionNote'],
  })
  .refine((input) => input.status === 'in_review' || Boolean(input.resolutionNote), {
    message: 'A resolution note is required to resolve or dismiss a report.',
    path: ['resolutionNote'],
  });

export type AdminUserQuery = z.infer<typeof adminUserQuerySchema>;
export type AdminProductQuery = z.infer<typeof adminProductQuerySchema>;
export type AdminReportQuery = z.infer<typeof adminReportQuerySchema>;
export type AdminAuditQuery = z.infer<typeof adminAuditQuerySchema>;
export type CreateReportInput = z.infer<typeof createReportSchema>;
export type ProductModerationInput = z.infer<typeof productModerationSchema>;
export type ReportStatusInput = z.infer<typeof reportStatusSchema>;
