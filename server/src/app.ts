import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { authRouter } from './routes/auth.js';
import { businessesRouter } from './routes/businesses.js';
import { locationsRouter } from './routes/locations.js';
import { staffRouter } from './routes/staff.js';
import { loyaltyProgramsRouter } from './routes/loyaltyPrograms.js';
import { customersRouter } from './routes/customers.js';
import { loyaltyCardsRouter } from './routes/loyaltyCards.js';
import { visitsRouter } from './routes/visits.js';
import { stampsRouter } from './routes/stamps.js';
import { pointsRouter } from './routes/points.js';
import { rewardsRouter } from './routes/rewards.js';
import { campaignsRouter } from './routes/campaigns.js';
import { referralsRouter } from './routes/referrals.js';
import { feedbackRouter } from './routes/feedback.js';
import { analyticsRouter } from './routes/analytics.js';
import { billingRouter } from './routes/billing.js';
import { walletRouter } from './routes/wallet.js';
import { qrRouter } from './routes/qr.js';
import { designRequestsRouter } from './routes/designRequests.js';
import { eventsRouter } from './routes/events.js';
import { notificationsRouter } from './routes/notifications.js';
import { adminRouter } from './routes/admin.js';
import { supportRouter } from './routes/support.js';
import { queueService } from './services/queueService.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();
  queueService.initWorkers();

  app.set('trust proxy', 1);
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true);
          return;
        }
        const allowedOrigins = env.appUrl
          .split(',')
          .map((u) => u.trim())
          .filter(Boolean);
        if (
          allowedOrigins.includes(origin) ||
          origin === 'https://loyora-server.vercel.app' ||
          /^https:\/\/.+\.vercel\.app$/.test(origin) ||
          /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/.test(
            origin,
          ) ||
          /^https:\/\/.+\.(devtunnels\.ms|ngrok-free\.app|ngrok\.io|trycloudflare\.com|loca\.lt)$/.test(
            origin,
          )
        ) {
          callback(null, true);
          return;
        }
        callback(null, false);
      },
      credentials: true,
    }),
  );
  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      max: env.isTest ? 5000 : 300,
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );

  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true, limit: '5mb' }));
  app.use(cookieParser());
  app.use('/uploads', express.static(path.resolve(__dirname, '../../uploads')));

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      service: 'loyora-api',
      status: 'ok',
      dbState: mongoose.connection.readyState,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/businesses', businessesRouter);
  app.use('/api/locations', locationsRouter);
  app.use('/api/staff', staffRouter);
  app.use('/api/loyalty-programs', loyaltyProgramsRouter);
  app.use('/api/customers', customersRouter);
  app.use('/api/loyalty-cards', loyaltyCardsRouter);
  app.use('/api/visits', visitsRouter);
  app.use('/api/stamps', stampsRouter);
  app.use('/api/points', pointsRouter);
  app.use('/api/rewards', rewardsRouter);
  app.use('/api/campaigns', campaignsRouter);
  app.use('/api/referrals', referralsRouter);
  app.use('/api/feedback', feedbackRouter);
  app.use('/api/analytics', analyticsRouter);
  app.use('/api/billing', billingRouter);
  app.use('/api/wallet', walletRouter);
  app.use('/api/qr', qrRouter);
  app.use('/api/events', eventsRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/support', supportRouter);
  app.use('/api/design-requests', designRequestsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
