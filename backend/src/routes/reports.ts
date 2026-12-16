import { Router } from 'express';

import { authenticate } from '../middleware/auth';
import { HttpError } from '../middleware/error';
import { createRateLimiter } from '../middleware/rateLimit';
import { createReport } from '../services/reports';
import { createReportSchema } from '../validators/admin';
import { emptyQuerySchema, validationMessage } from '../validators/validation';

/** Authenticated users submit reports; only the admin router can manage them. */
export function createReportsRouter(): Router {
  const router = Router();
  router.use(createRateLimiter({ windowMs: 60_000, max: 20 }));
  router.use(authenticate);

  router.post('/', async (req, res, next) => {
    const body = createReportSchema.safeParse(req.body ?? {});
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
      res.status(201).json(await createReport(req.auth!.uid, req.auth!.role, body.data));
    } catch (error) {
      next(error);
    }
  });

  return router;
}
