import crypto from 'node:crypto';
import { EmailOtp } from '../models/EmailOtp.js';
import { ApiError } from '../utils/ApiError.js';

export const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const MAX_OTP_ATTEMPTS = 5;
export const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds between resends
export const MAX_OTPS_PER_HOUR = 5;
const ONE_HOUR_MS = 60 * 60 * 1000;

export function generateOtpCode() {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
}

export function hashOtpCode(purpose, email, salt, code) {
  const payload = `${purpose}:${email.toLowerCase()}:${salt}:${code}`;
  return crypto.createHash('sha256').update(payload).digest('hex');
}

function hashesMatch(expectedHex, actualHex) {
  const a = Buffer.from(expectedHex, 'hex');
  const b = Buffer.from(actualHex, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Checks resend cooldown and hourly cap for (email, purpose).
 * Returns { allowed: true } or { allowed: false, reason, retryAfterSeconds? }.
 */
export async function checkOtpSendLimit(email, purpose) {
  const normalizedEmail = email.toLowerCase();
  const oneHourAgo = new Date(Date.now() - ONE_HOUR_MS);

  const [latest, hourlyCount] = await Promise.all([
    EmailOtp.findOne({ email: normalizedEmail, purpose }).sort({ createdAt: -1 }),
    EmailOtp.countDocuments({
      email: normalizedEmail,
      purpose,
      createdAt: { $gte: oneHourAgo },
    }),
  ]);

  if (latest) {
    const elapsed = Date.now() - latest.createdAt.getTime();
    if (elapsed < RESEND_COOLDOWN_MS) {
      return {
        allowed: false,
        reason: 'cooldown',
        retryAfterSeconds: Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000),
      };
    }
  }

  if (hourlyCount >= MAX_OTPS_PER_HOUR) {
    return {
      allowed: false,
      reason: 'hourly_limit',
      retryAfterSeconds: 3600,
    };
  }

  return { allowed: true };
}

/**
 * Generates, hashes, and persists a new single-use 10-minute OTP for a specific purpose.
 * Invalidates any previously active OTPs for the same (email, purpose).
 */
export async function issueOtp({ userId, email, purpose, enforceLimits = true }) {
  const normalizedEmail = email.toLowerCase();

  if (enforceLimits) {
    const check = await checkOtpSendLimit(normalizedEmail, purpose);
    if (!check.allowed) {
      if (check.reason === 'cooldown') {
        throw new ApiError(
          429,
          `Please wait ${check.retryAfterSeconds} seconds before requesting another code.`
        );
      }
      throw new ApiError(
        429,
        'Too many verification codes requested this hour. Please try again later.'
      );
    }
  }

  // Invalidate older unused codes for this same email + purpose
  await EmailOtp.updateMany(
    {
      email: normalizedEmail,
      purpose,
      usedAt: null,
      invalidatedAt: null,
    },
    { $set: { invalidatedAt: new Date() } }
  );

  const code = generateOtpCode();
  const salt = crypto.randomBytes(16).toString('hex');
  const codeHash = hashOtpCode(purpose, normalizedEmail, salt, code);
  const expiresAt = new Date(Date.now() + OTP_TTL_MS);

  const otpDoc = await EmailOtp.create({
    userId,
    email: normalizedEmail,
    purpose,
    codeHash,
    salt,
    expiresAt,
  });

  return { otpDoc, code, expiresAt };
}

/**
 * Verifies a 6-digit OTP strictly scoped to (email, purpose).
 * Enforces expiry, single-use, constant-time hash comparison, and max attempts.
 */
export async function verifyAndConsumeOtp({ email, purpose, code }) {
  const normalizedEmail = email.toLowerCase();
  const now = new Date();

  const record = await EmailOtp.findOne({
    email: normalizedEmail,
    purpose,
    usedAt: null,
    invalidatedAt: null,
  }).sort({ createdAt: -1 });

  if (!record) {
    throw new ApiError(400, 'Invalid or expired code. Please request a new one.');
  }

  if (record.expiresAt <= now) {
    record.invalidatedAt = now;
    await record.save();
    throw new ApiError(400, 'This code has expired. Please request a new one.');
  }

  if (record.attempts >= MAX_OTP_ATTEMPTS) {
    record.invalidatedAt = now;
    await record.save();
    throw new ApiError(
      429,
      'Maximum verification attempts exceeded. Please request a new code.'
    );
  }

  const incomingHash = hashOtpCode(purpose, normalizedEmail, record.salt, code);
  if (!hashesMatch(record.codeHash, incomingHash)) {
    record.attempts += 1;
    const locked = record.attempts >= MAX_OTP_ATTEMPTS;
    if (locked) {
      record.invalidatedAt = now;
    }
    await record.save();

    if (locked) {
      throw new ApiError(
        429,
        'Maximum verification attempts exceeded. This code has been invalidated — please request a new one.'
      );
    }

    const remaining = MAX_OTP_ATTEMPTS - record.attempts;
    throw new ApiError(
      400,
      `Invalid code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`
    );
  }

  record.usedAt = now;
  await record.save();
  return record;
}
