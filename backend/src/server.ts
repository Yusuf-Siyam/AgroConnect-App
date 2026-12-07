import { createApp } from './app';
import { env } from './config/env';
import { photoAdviceStatus } from './config/photoAdvice';
import { getCloudinaryService } from './services/cloudinary';

// Log safe flags so a stale process or wrong .env is obvious at startup.
const aiStatus = photoAdviceStatus();
console.log('[agroconnect-backend] config', {
  nodeEnv: env.nodeEnv,
  port: env.port,
  localWebOriginsAllowed: env.nodeEnv !== 'production',
  cloudinaryConfigured: getCloudinaryService().isConfigured(),
  diseaseProvider: aiStatus.provider,
  photoAdviceConfigured: aiStatus.photoAdviceConfigured,
  geminiKeyPresent: aiStatus.geminiApiKeyPresent,
  geminiVisionModelPresent: aiStatus.geminiVisionModelPresent,
});

const app = createApp();

const server = app.listen(env.port, '0.0.0.0', () => {
  console.log(
    `[agroconnect-backend] listening on port ${env.port} (http://127.0.0.1:${env.port}, health: http://127.0.0.1:${env.port}/api/health)`,
  );
});

server.on('error', (error: NodeJS.ErrnoException) => {
  if (error.code === 'EADDRINUSE') {
    console.error(
      `[agroconnect-backend] port ${env.port} is already in use. Stop the other backend process or change PORT in backend/.env.`,
    );
  } else {
    console.error('[agroconnect-backend] failed to start', { code: error.code, message: error.message });
  }
  process.exitCode = 1;
});

function shutdown(signal: string): void {
  server.close(() => {
    console.log(`[agroconnect-backend] stopped by ${signal}`);
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
