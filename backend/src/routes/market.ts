import { Router } from 'express';

import { authenticate, requireRole } from '../middleware/auth';
import { HttpError } from '../middleware/error';
import { createRateLimiter } from '../middleware/rateLimit';
import {
  getMarketComparison,
  getMarketPrediction,
  getMyPriceComparison,
  listPriceHistory,
} from '../services/market';
import {
  marketComparisonQuerySchema,
  marketQuerySchema,
  myPriceComparisonQuerySchema,
  pricePredictionQuerySchema,
} from '../validators/market';
import { validationMessage } from '../validators/validation';

export function createMarketRouter(): Router {
  const router = Router();

  router.use(createRateLimiter({ windowMs: 60_000, max: 120 }));
  router.use(authenticate);

  router.get('/comparison', async (req, res, next) => {
    const query = marketComparisonQuerySchema.safeParse(req.query);
    if (!query.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(query.error)));
      return;
    }

    try {
      res.json(await getMarketComparison(query.data));
    } catch (error) {
      next(error);
    }
  });

  router.get('/my-comparison', requireRole('farmer'), async (req, res, next) => {
    const query = myPriceComparisonQuerySchema.safeParse(req.query);
    if (!query.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(query.error)));
      return;
    }

    try {
      res.json(await getMyPriceComparison(req.auth!.uid, query.data.productId));
    } catch (error) {
      next(error);
    }
  });

  router.get('/prediction', requireRole('farmer'), async (req, res, next) => {
    const query = pricePredictionQuerySchema.safeParse(req.query);
    if (!query.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(query.error)));
      return;
    }

    try {
      res.json(await getMarketPrediction(query.data));
    } catch (error) {
      next(error);
    }
  });

  router.get('/', async (req, res, next) => {
    const query = marketQuerySchema.safeParse(req.query);
    if (!query.success) {
      next(new HttpError(400, 'VALIDATION_ERROR', validationMessage(query.error)));
      return;
    }

    try {
      res.json(await listPriceHistory(query.data));
    } catch (error) {
      next(error);
    }
  });

  return router;
}
