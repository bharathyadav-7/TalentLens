import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

export const REFRESH_COOKIE_NAME = 'tl_refresh_token';

const DURATION_UNITS = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

export function parseDurationToMs(duration) {
  const match = /^(\d+)([smhd])$/.exec(String(duration).trim());
  if (!match) {
    throw new Error(`Invalid duration format: ${duration}`);
  }
  return Number(match[1]) * DURATION_UNITS[match[2]];
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function signAccessToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      type: 'access',
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN }
  );
}

function signRefreshToken(userId) {
  return jwt.sign(
    {
      sub: userId.toString(),
      jti: crypto.randomUUID(),
      type: 'refresh',
    },
    env.JWT_REFRESH_SECRET,
    { expiresIn: env.JWT_REFRESH_EXPIRES_IN }
  );
}

function getCookieOptions() {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.RESOLVED_COOKIE_SAME_SITE,
    path: '/api/auth',
  };
}

export function setRefreshCookie(res, token) {
  const maxAge = parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN);
  res.cookie(REFRESH_COOKIE_NAME, token, {
    ...getCookieOptions(),
    maxAge,
  });
}

export function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE_NAME, getCookieOptions());
}

export async function createRefreshSession(userId) {
  const rawToken = signRefreshToken(userId);
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN));

  await RefreshToken.create({
    userId,
    tokenHash,
    expiresAt,
  });

  return { rawToken, tokenHash };
}

export async function rotateRefreshSession(rawToken) {
  if (!rawToken) {
    throw new ApiError(401, 'Refresh token missing');
  }

  let payload;
  try {
    payload = jwt.verify(rawToken, env.JWT_REFRESH_SECRET);
  } catch {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  if (payload.type !== 'refresh' || !payload.sub) {
    throw new ApiError(401, 'Invalid refresh token type');
  }

  const incomingHash = hashToken(rawToken);
  const stored = await RefreshToken.findOne({ tokenHash: incomingHash });

  if (!stored) {
    throw new ApiError(401, 'Refresh session not found');
  }

  // Reuse detection: presenting a previously rotated/revoked token
  // indicates possible theft, so revoke every active session for this user.
  if (stored.revokedAt) {
    await RefreshToken.updateMany(
      { userId: stored.userId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw new ApiError(401, 'Session revoked due to token reuse. Please sign in again.');
  }

  if (stored.expiresAt <= new Date()) {
    stored.revokedAt = new Date();
    await stored.save();
    throw new ApiError(401, 'Refresh token expired');
  }

  const user = await User.findById(stored.userId);
  if (!user || !user.isVerified) {
    stored.revokedAt = new Date();
    await stored.save();
    throw new ApiError(401, 'User session is no longer valid');
  }

  const { rawToken: nextRawToken, tokenHash: nextTokenHash } =
    await createRefreshSession(user._id);

  stored.revokedAt = new Date();
  stored.replacedByTokenHash = nextTokenHash;
  await stored.save();

  const accessToken = signAccessToken(user);

  return { user, accessToken, refreshToken: nextRawToken };
}

export async function revokeRefreshSession(rawToken) {
  if (!rawToken) return;
  const tokenHash = hashToken(rawToken);
  await RefreshToken.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export async function revokeAllUserSessions(userId) {
  await RefreshToken.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}
