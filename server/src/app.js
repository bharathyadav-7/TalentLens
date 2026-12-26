import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/error.middleware.js';
import { apiLimiter } from './middleware/rateLimit.middleware.js';
import analyticsRoutes from './routes/analytics.routes.js';
import applicationRoutes from './routes/application.routes.js';
import authRoutes from './routes/auth.routes.js';
import jobRoutes from './routes/job.routes.js';
import profileRoutes from './routes/profile.routes.js';
import protectedRoutes from './routes/protected.routes.js';

export function createApp() {
  const app = express();

  // Required behind Render / reverse proxies so rate-limiting and secure cookies work properly
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        // Allow non-browser clients (curl/health checks) and exact allowlisted origins
        if (!origin || env.ALLOWED_ORIGINS.includes(origin.replace(/\/+$/, ''))) {
          return callback(null, true);
        }
        return callback(new Error(`Origin not allowed by CORS: ${origin}`));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use('/api', apiLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'talentlens-server',
      environment: env.NODE_ENV,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/jobs', jobRoutes);
  app.use('/api/profile', profileRoutes);
  app.use('/api/applications', applicationRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/protected', protectedRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
