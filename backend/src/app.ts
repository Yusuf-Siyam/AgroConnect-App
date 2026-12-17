import cors from 'cors';
import express from 'express';

import { isCorsOriginAllowed } from './config/cors';
import { env } from './config/env';
import { errorHandler, notFoundHandler } from './middleware/error';
import { setPushProvider } from './services/notifications';
import type { PushProvider } from './types/notification';
import { createAdminRouter } from './routes/admin';
import { createAiRouter } from './routes/ai';
import { createAnalyticsRouter } from './routes/analytics';
import { createAuthRouter } from './routes/auth';
import { createCartRouter } from './routes/cart';
import { createCategoriesRouter } from './routes/categories';
import { createChatRouter } from './routes/chat';
import { createNotificationsRouter } from './routes/notifications';
import { createFarmerProfileRouter } from './routes/farmers';
import { createHarvestRecordsRouter } from './routes/harvestRecords';
import { createBuyerMarketplaceRouter } from './routes/marketplace';
import { createMarketRouter } from './routes/market';
import { createDeliveryRouter } from './routes/delivery';
import { createOrdersRouter } from './routes/orders';
import { createPaymentsRouter } from './routes/payments';
import { createEmergencyListingsRouter } from './routes/emergencyListings';
import { createGroupPurchasesRouter } from './routes/groupPurchases';
import { createProductBatchesRouter } from './routes/productBatches';
import { createProductsRouter } from './routes/products';
import { createReputationRouter } from './routes/reputation';
import { createReportsRouter } from './routes/reports';
import { createReviewsRouter } from './routes/reviews';
import { createUploadsRouter } from './routes/uploads';
import { createWeatherRouter } from './routes/weather';
import { createWishlistRouter } from './routes/wishlist';
import { healthRouter } from './routes/health';

/** Providers are injected only by tests; production always uses the real adapter. */
export type AppOptions = {
  aiTextProvider?: Parameters<typeof createAiRouter>[0];
  cropDiseaseClassifier?: Parameters<typeof createAiRouter>[1];
  plantPhotoAdvisor?: Parameters<typeof createAiRouter>[2];
  /** Push provider is injected only by tests; production uses FCM. */
  pushProvider?: PushProvider;
};

export function createApp(options: AppOptions = {}) {
  if (options.pushProvider) setPushProvider(options.pushProvider);

  const app = express();

  const isJsonRequest = (req: { headers: Record<string, unknown> }): boolean =>
    String(req.headers['content-type'] ?? '').toLowerCase().includes('application/json');

  app.disable('x-powered-by');
  app.use(
    cors({
      origin: (origin, callback) => {
        callback(null, isCorsOriginAllowed(origin, env.nodeEnv, env.corsOrigins));
      },
    }),
  );
  // Diagnosis images travel once as base64 JSON; other JSON bodies stay at 1 MB.
  app.use(
    express.json({
      limit: '1mb',
      type: (req) => isJsonRequest(req as { headers: Record<string, unknown> }) && !(req.url ?? '').startsWith('/api/ai/diagnose'),
    }),
  );
  app.use('/api/ai/diagnose', express.json({ limit: '7mb', type: (req) => isJsonRequest(req as { headers: Record<string, unknown> }) }));

  app.use('/api/health', healthRouter);
  app.use('/api/auth', createAuthRouter());
  app.use('/api/products', createProductsRouter());
  app.use('/api/marketplace', createBuyerMarketplaceRouter());
  app.use('/api/categories', createCategoriesRouter());
  app.use('/api/farmers', createFarmerProfileRouter());
  app.use('/api/harvest-records', createHarvestRecordsRouter());
  app.use('/api/product-batches', createProductBatchesRouter());
  app.use('/api/emergency-listings', createEmergencyListingsRouter());
  app.use('/api/group-purchases', createGroupPurchasesRouter());
  app.use('/api/cart', createCartRouter());
  app.use('/api/wishlist', createWishlistRouter());
  app.use('/api/reviews', createReviewsRouter());
  app.use('/api/orders', createOrdersRouter());
  app.use('/api/payments', createPaymentsRouter());
  app.use('/api/delivery', createDeliveryRouter());
  app.use('/api/chat', createChatRouter());
  app.use('/api/notifications', createNotificationsRouter());
  app.use('/api/uploads', createUploadsRouter());
  app.use('/api/ai', createAiRouter(options.aiTextProvider, options.cropDiseaseClassifier, options.plantPhotoAdvisor));
  app.use('/api/analytics', createAnalyticsRouter());
  app.use('/api/weather', createWeatherRouter());
  app.use('/api/market', createMarketRouter());
  app.use('/api/reputation', createReputationRouter());
  app.use('/api/reports', createReportsRouter());
  app.use('/api/admin', createAdminRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
