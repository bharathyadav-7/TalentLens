import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  // Single URL or comma-separated list (e.g. https://talentlens.vercel.app,http://localhost:5173)
  CLIENT_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  COOKIE_SAME_SITE: z.enum(['lax', 'none', 'strict']).optional(),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  ML_SERVICE_URL: z.string().url().default('http://localhost:8000'),
  ML_SERVICE_SECRET: z
    .string()
    .min(16, 'ML_SERVICE_SECRET must be at least 16 characters'),
  // Brevo HTTP API (required at runtime when sending OTP / confirmation emails)
  BREVO_API_KEY: z.string().optional().default(''),
  BREVO_SENDER_EMAIL: z.string().optional().default(''),
  BREVO_SENDER_NAME: z.string().optional().default('TalentLens'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  throw new Error(`Invalid environment configuration:\n${details}`);
}

if (parsed.data.JWT_ACCESS_SECRET === parsed.data.JWT_REFRESH_SECRET) {
  throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different');
}

const allowedOrigins = parsed.data.CLIENT_ORIGIN.split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const cookieSameSite =
  parsed.data.COOKIE_SAME_SITE ||
  (parsed.data.NODE_ENV === 'production' ? 'none' : 'lax');

export const env = {
  ...parsed.data,
  ALLOWED_ORIGINS: allowedOrigins,
  RESOLVED_COOKIE_SAME_SITE: cookieSameSite,
};
