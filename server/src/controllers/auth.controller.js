import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import {
  REFRESH_COOKIE_NAME,
  clearRefreshCookie,
  createRefreshSession,
  revokeRefreshSession,
  rotateRefreshSession,
  setRefreshCookie,
  signAccessToken,
} from '../services/token.service.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const BCRYPT_ROUNDS = env.NODE_ENV === 'test' ? 4 : 12;

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    throw new ApiError(409, 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({ name, email, passwordHash, role });

  const accessToken = signAccessToken(user);
  const { rawToken } = await createRefreshSession(user._id);
  setRefreshCookie(res, rawToken);

  res.status(201).json({
    user: user.toJSON(),
    accessToken,
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const accessToken = signAccessToken(user);
  const { rawToken } = await createRefreshSession(user._id);
  setRefreshCookie(res, rawToken);

  res.json({
    user: user.toJSON(),
    accessToken,
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];

  try {
    const { user, accessToken, refreshToken } =
      await rotateRefreshSession(rawToken);
    setRefreshCookie(res, refreshToken);
    res.json({
      user: user.toJSON(),
      accessToken,
    });
  } catch (err) {
    clearRefreshCookie(res);
    throw err;
  }
});

export const logout = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  await revokeRefreshSession(rawToken);
  clearRefreshCookie(res);
  res.json({ message: 'Logged out successfully' });
});

export const me = asyncHandler(async (req, res) => {
  res.json({ user: req.user.toJSON() });
});
