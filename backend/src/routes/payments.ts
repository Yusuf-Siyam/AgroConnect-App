import { Router } from 'express';

import { authenticate, requireRole } from '../middleware/auth';
import { HttpError } from '../middleware/error';
import { createRateLimiter } from '../middleware/rateLimit';
import {
  getPaymentForUser,
  confirmTestPayment,
  handlePaymentCallback,
  initiateOrderPayment,
  listPaymentHistory,
  refundPaidPayment,
} from '../services/payments';
import {
  initiatePaymentSchema,
  paymentCallbackSchema,
  paymentHistoryQuerySchema,
  paymentIdParamSchema,
  refundPaymentSchema,
} from '../validators/payments';
import { validationMessage } from '../validators/validation';

export function createPaymentsRouter(): Router {
  const router = Router();

  // Gateway callback is server-to-server in production. It is still verified by
  // signature/reference lookup and is rate-limited; no client auth is assumed.
  router.post(
    '/callback',
    createRateLimiter({ windowMs: 60_000, max: 60 }),
    async (req, res, next) => {
      const body = paymentCallbackSchema.safeParse(req.body);
      if (!body.success) {
        next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(body.error)));
        return;
      }

      try {
        res.json(await handlePaymentCallback(body.data));
      } catch (error) {
        next(error);
      }
    },
  );

  router.use(createRateLimiter({ windowMs: 60_000, max: 60 }));
  router.use(authenticate);

  router.post('/initiate', requireRole('buyer'), async (req, res, next) => {
    const body = initiatePaymentSchema.safeParse(req.body);
    if (!body.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(body.error)));
      return;
    }

    try {
      res.status(201).json(await initiateOrderPayment(req.auth!.uid, body.data));
    } catch (error) {
      next(error);
    }
  });

  router.get('/history', requireRole('buyer', 'farmer', 'admin'), async (req, res, next) => {
    const query = paymentHistoryQuerySchema.safeParse(req.query);
    if (!query.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(query.error)));
      return;
    }

    try {
      res.json(await listPaymentHistory(req.auth!.uid, req.auth!.role, query.data));
    } catch (error) {
      next(error);
    }
  });

  // Test-double confirmation endpoint: buyer explicitly confirms a previously
  // initiated placeholder payment. Server still verifies deterministic token and
  // performs the same idempotent paid transition as /callback.
  router.post('/:paymentId/confirm-test', requireRole('buyer'), async (req, res, next) => {
    const params = paymentIdParamSchema.safeParse(req.params);
    if (!params.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(params.error)));
      return;
    }
    try {
      res.json(await confirmTestPayment(req.auth!.uid, params.data.paymentId));
    } catch (error) {
      next(error);
    }
  });

  router.get('/:paymentId', requireRole('buyer', 'farmer', 'admin'), async (req, res, next) => {
    const params = paymentIdParamSchema.safeParse(req.params);
    if (!params.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(params.error)));
      return;
    }

    try {
      res.json(await getPaymentForUser(req.auth!.uid, req.auth!.role, params.data.paymentId));
    } catch (error) {
      next(error);
    }
  });

  router.post('/:paymentId/refund', requireRole('buyer', 'admin'), async (req, res, next) => {
    const params = paymentIdParamSchema.safeParse(req.params);
    const body = refundPaymentSchema.safeParse(req.body ?? {});
    if (!params.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(params.error)));
      return;
    }
    if (!body.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(body.error)));
      return;
    }

    try {
      const role = req.auth!.role === 'admin' ? 'admin' : 'buyer';
      res.json(await refundPaidPayment(req.auth!.uid, role, params.data.paymentId, body.data));
    } catch (error) {
      next(error);
    }
  });

  return router;
}
