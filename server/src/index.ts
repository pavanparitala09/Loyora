import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';

async function bootstrap() {
  await connectDatabase();
  const app = createApp();
  app.listen(env.port, '0.0.0.0', () => {
    logger.info(`FourthVisit API listening on port ${env.port}`, { env: env.nodeEnv });
  });
}

bootstrap().catch((err) => {
  logger.error('Failed to start server', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
