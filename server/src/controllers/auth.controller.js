import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import {
  sendPasswordChangedEmail,
  sendPasswordResetOtpEmail,
  sendVerificationOtpEmail,
} from '../services/email.service.js';
import {
  checkOtpSendLimit,
  issueOtp,
  verifyAndConsumeOtp,
} from '../services/otp.service.js';
import {
  REFRESH_COOKIE_NAME,
  clearRefreshCookie,
  createRefreshSession,
  revokeAllUserSessions,
  revokeRefreshSession,
  rotateRefreshSession,
  setRefreshCookie,
  signAccessToken,
} from '../services/token.service.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const BCRYPT_ROUNDS = env.NODE_ENV === 'test' ? 4 : 12;

const GENERIC_RESEND_MSG =
  'If an unverified account exists for this Gmail address, a new 6-digit verification code has been sent.';

const GENERIC_FORGOT_MSG =
  'If an account exists for this Gmail address, a 6-digit password reset code has been sent.';

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    if (!existing.isVerified) {
      throw new ApiError(
        409,
        'This Gmail is already registered but not verified yet. Please verify your email or request a new code.',
        [{ field: 'email', message: 'Unverified account exists' }]
      );
    }
    throw new ApiError(409, 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({
    name,
    email,
    passwordHash,
    role,
    isVerified: false,
  });

  const { code } = await issueOtp({
    userId: user._id,
    email: user.email,
    purpose: 'verify_email',
    enforceLimits: false,
  });

  try {
    await sendVerificationOtpEmail({
      to: user.email,
      name: user.name,
      code,
    });
  } catch (err) {
    // Allow user to resend later without leaving them unable to proceed;
    // still surface email delivery error clearly.
    throw err;
  }

  res.status(201).json({
    email: user.email,
    requiresVerification: true,
    message:
      'Account created! Enter the 6-digit verification code sent to your Gmail address.',
  });
});

export const verifyEmail = asyncHandler(async (req, res) => {
  const { email, code } = req.body;

  const user = await User.findOne({ email });
  if (!user) {
    throw new ApiError(400, 'Invalid or expired code. Please request a new one.');
  }

  if (user.isVerified) {
    return res.json({
      message: 'Your email is already verified. Please sign in.',
      alreadyVerified: true,
    });
  }

  await verifyAndConsumeOtp({ email, purpose: 'verify_email', code });

  user.isVerified = true;
  user.verifiedAt = new Date();
  await user.save();

  const accessToken = signAccessToken(user);
  const { rawToken } = await createRefreshSession(user._id);
  setRefreshCookie(res, rawToken);

  res.json({
    user: user.toJSON(),
    accessToken,
    message: 'Gmail verified successfully. Welcome to TalentLens!',
  });
});

export const resendVerification = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });

  if (user && !user.isVerified) {
    const limit = await checkOtpSendLimit(email, 'verify_email');
    if (limit.allowed) {
      const { code } = await issueOtp({
        userId: user._id,
        email: user.email,
        purpose: 'verify_email',
        enforceLimits: false,
      });
      await sendVerificationOtpEmail({
        to: user.email,
        name: user.name,
        code,
      });
    }
  }

  // Always return the same generic response to prevent account enumeration
  res.json({ message: GENERIC_RESEND_MSG });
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

  if (!user.isVerified) {
    return res.status(403).json({
      error: 'Please verify your Gmail address before signing in.',
      requiresVerification: true,
      email: user.email,
    });
  }

  const accessToken = signAccessToken(user);
  const { rawToken } = await createRefreshSession(user._id);
  setRefreshCookie(res, rawToken);

  res.json({
    user: user.toJSON(),
    accessToken,
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email });

  if (user) {
    const limit = await checkOtpSendLimit(email, 'reset_password');
    if (limit.allowed) {
      const { code } = await issueOtp({
        userId: user._id,
        email: user.email,
        purpose: 'reset_password',
        enforceLimits: false,
      });
      await sendPasswordResetOtpEmail({
        to: user.email,
        name: user.name,
        code,
      });
    }
  }

  // Identical status and body whether or not the email exists (anti-enumeration)
  res.json({ message: GENERIC_FORGOT_MSG });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { email, code, newPassword } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    // Still avoid revealing existence
    throw new ApiError(400, 'Invalid or expired code. Please request a new one.');
  }

  await verifyAndConsumeOtp({ email, purpose: 'reset_password', code });

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  // Proving ownership of the Gmail inbox also satisfies verification
  if (!user.isVerified) {
    user.isVerified = true;
    user.verifiedAt = new Date();
  }
  await user.save();

  // Revoke ALL active refresh token sessions across all devices
  await revokeAllUserSessions(user._id);
  clearRefreshCookie(res);

  await sendPasswordChangedEmail({
    to: user.email,
    name: user.name,
  });

  res.json({
    message:
      'Password reset successfully. All previous sessions have been signed out — please sign in with your new password.',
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
