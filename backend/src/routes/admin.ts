import { Router } from 'express';
import type { ZodError } from 'zod';

import { authenticate, requireRole } from '../middleware/auth';
import { HttpError } from '../middleware/error';
import { createRateLimiter } from '../middleware/rateLimit';
import {
  getAdminAnalytics,
  getAdminOrder,
  getAdminOverview,
  listAdminCommissions,
  listAdminOrders,
  listAdminPayments,
  listAdminProducts,
  listAdminUsers,
  moderateProduct,
  setUserVerification,
} from '../services/admin';
import { listAdminAuditLogs, logAdminAction } from '../services/adminAudit';
import { evaluateOpenGroupPurchases } from '../services/groupPurchase';
import {
  listFarmerIds,
  recomputeAllFarmerReputations,
  recomputeFarmerReputation,
} from '../services/reputation';
import { listReports, updateReportStatus } from '../services/reports';
import {
  adminAuditQuerySchema,
  adminProductIdParamSchema,
  adminProductQuerySchema,
  adminReportIdParamSchema,
  adminReportQuerySchema,
  adminUserIdParamSchema,
  adminUserQuerySchema,
  productModerationSchema,
  reputationRecomputeSchema,
  reportStatusSchema,
  userVerificationSchema,
} from '../validators/admin';
import { orderIdParamSchema, orderQuerySchema } from '../validators/order';
import { paymentHistoryQuerySchema } from '../validators/payments';
import { emptyQuerySchema, validationMessage } from '../validators/validation';

function firstValidationMessage(
  ...results: readonly { success: boolean; error?: ZodError }[]
): string | undefined {
  for (const result of results) {
    if (!result.success && result.error) return validationMessage(result.error);
  }
  return undefined;
}

/** Phase 11 maintenance plus the Phase 12 governance surface. No payments here. */
export function createAdminRouter(): Router {
  const router = Router();
  router.use(createRateLimiter({ windowMs: 60_000, max: 120 }));
  router.use(authenticate, requireRole('admin'));
  router.use((req, _res, next) => {
    if (req.auth?.claims.admin !== true) {
      next(new HttpError(403, 'FORBIDDEN', 'Admin custom claim is required.'));
      return;
    }
    next();
  });

  router.get('/overview', async (_req, res, next) => {
    try {
      res.json(await getAdminOverview());
    } catch (error) {
      next(error);
    }
  });

  router.get('/users', async (req, res, next) => {
    const query = adminUserQuerySchema.safeParse(req.query);
    if (!query.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(query.error)));
      return;
    }
    try {
      res.json(await listAdminUsers(query.data));
    } catch (error) {
      next(error);
    }
  });

  router.patch('/users/:uid/verification', async (req, res, next) => {
    const params = adminUserIdParamSchema.safeParse(req.params);
    const body = userVerificationSchema.safeParse(req.body ?? {});
    const query = emptyQuerySchema.safeParse(req.query);
    const failure = firstValidationMessage(params, body, query);
    if (!params.success || !body.success || !query.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', failure ?? 'Invalid request.'));
      return;
    }
    try {
      res.json(await setUserVerification(params.data.uid, body.data.isVerified, req.auth!.uid));
    } catch (error) {
      next(error);
    }
  });

  router.get('/products', async (req, res, next) => {
    const query = adminProductQuerySchema.safeParse(req.query);
    if (!query.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(query.error)));
      return;
    }
    try {
      res.json(await listAdminProducts(query.data));
    } catch (error) {
      next(error);
    }
  });

  router.patch('/products/:productId/moderation', async (req, res, next) => {
    const params = adminProductIdParamSchema.safeParse(req.params);
    const body = productModerationSchema.safeParse(req.body ?? {});
    const query = emptyQuerySchema.safeParse(req.query);
    const failure = firstValidationMessage(params, body, query);
    if (!params.success || !body.success || !query.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', failure ?? 'Invalid request.'));
      return;
    }
    try {
      res.json(
        await moderateProduct(params.data.productId, body.data, req.auth!.uid),
      );
    } catch (error) {
      next(error);
    }
  });

  router.get('/reports', async (req, res, next) => {
    const query = adminReportQuerySchema.safeParse(req.query);
    if (!query.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(query.error)));
      return;
    }
    try {
      res.json(await listReports(query.data));
    } catch (error) {
      next(error);
    }
  });

  router.patch('/reports/:reportId', async (req, res, next) => {
    const params = adminReportIdParamSchema.safeParse(req.params);
    const body = reportStatusSchema.safeParse(req.body ?? {});
    const query = emptyQuerySchema.safeParse(req.query);
    const failure = firstValidationMessage(params, body, query);
    if (!params.success || !body.success || !query.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', failure ?? 'Invalid request.'));
      return;
    }
    try {
      res.json(await updateReportStatus(params.data.reportId, req.auth!.uid, body.data));
    } catch (error) {
      next(error);
    }
  });

  router.get('/orders', async (req, res, next) => {
    const query = orderQuerySchema.safeParse(req.query);
    if (!query.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(query.error)));
      return;
    }
    try {
      res.json(await listAdminOrders(query.data));
    } catch (error) {
      next(error);
    }
  });

  router.get('/orders/:orderId', async (req, res, next) => {
    const params = orderIdParamSchema.safeParse(req.params);
    const query = emptyQuerySchema.safeParse(req.query);
    const failure = firstValidationMessage(params, query);
    if (!params.success || !query.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', failure ?? 'Invalid request.'));
      return;
    }
    try {
      res.json(await getAdminOrder(params.data.orderId));
    } catch (error) {
      next(error);
    }
  });

  router.get('/payments', async (req, res, next) => {
    const query = paymentHistoryQuerySchema.safeParse(req.query);
    if (!query.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(query.error)));
      return;
    }
    try {
      res.json(await listAdminPayments(query.data));
    } catch (error) {
      next(error);
    }
  });

  router.get('/commissions', async (req, res, next) => {
    const query = adminAuditQuerySchema.safeParse(req.query);
    if (!query.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(query.error)));
      return;
    }
    try {
      res.json(await listAdminCommissions(query.data));
    } catch (error) {
      next(error);
    }
  });

  router.get('/analytics', async (_req, res, next) => {
    try {
      res.json(await getAdminAnalytics());
    } catch (error) {
      next(error);
    }
  });

  router.get('/audit', async (req, res, next) => {
    const query = adminAuditQuerySchema.safeParse(req.query);
    if (!query.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(query.error)));
      return;
    }
    try {
      res.json(await listAdminAuditLogs(query.data));
    } catch (error) {
      next(error);
    }
  });

  router.post('/reputation/recompute', async (req, res, next) => {
    const body = reputationRecomputeSchema.safeParse(req.body ?? {});
    const query = emptyQuerySchema.safeParse(req.query);
    if (!body.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(body.error)));
      return;
    }
    if (!query.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(query.error)));
      return;
    }

    try {
      if (body.data.farmerId) {
        const allowed = await listFarmerIds();
        if (!allowed.includes(body.data.farmerId)) {
          throw new HttpError(404, 'FARMER_NOT_FOUND', 'Farmer profile not found.');
        }
        const reputation = await recomputeFarmerReputation(body.data.farmerId);
        await logAdminAction({
          action: 'reputation.recompute',
          targetType: 'user',
          targetId: body.data.farmerId,
          actorId: req.auth!.uid,
        });
        res.json({ recomputed: 1, reputation });
        return;
      }
      const recomputed = await recomputeAllFarmerReputations();
      await logAdminAction({
        action: 'reputation.recompute',
        targetType: 'system',
        targetId: 'all',
        actorId: req.auth!.uid,
        details: `recomputed: ${recomputed}`,
      });
      res.json({ recomputed });
    } catch (error) {
      next(error);
    }
  });

  router.post('/group-purchases/evaluate', async (req, res, next) => {
    const body = emptyQuerySchema.safeParse(req.body ?? {});
    const query = emptyQuerySchema.safeParse(req.query);
    if (!body.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(body.error)));
      return;
    }
    if (!query.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(query.error)));
      return;
    }
    try {
      const result = await evaluateOpenGroupPurchases();
      await logAdminAction({
        action: 'groupPurchase.evaluate',
        targetType: 'system',
        targetId: 'open',
        actorId: req.auth!.uid,
        details: `evaluated: ${result.evaluated}`,
      });
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
