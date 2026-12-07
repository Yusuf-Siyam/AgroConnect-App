import { Router } from 'express';

import { photoAdviceStatus } from '../config/photoAdvice';
import { getCloudinaryService } from '../services/cloudinary';

export const healthRouter = Router();

healthRouter.get('/', (_req, res) => {
  const ai = photoAdviceStatus();
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    // Safe operational booleans only: no key, secret, model name or image is exposed.
    cloudinaryConfigured: getCloudinaryService().isConfigured(),
    photoAdviceConfigured: ai.photoAdviceConfigured,
    ai,
  });
});
