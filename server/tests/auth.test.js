import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../src/services/email.service.js', () => ({
  sendVerificationOtpEmail: vi.fn().mockResolvedValue(undefined),
  sendPasswordResetOtpEmail: vi.fn().mockResolvedValue(undefined),
  sendPasswordChangedEmail: vi.fn().mockResolvedValue(undefined),
}));

import { EmailOtp } from '../src/models/EmailOtp.js';
import { RefreshToken } from '../src/models/RefreshToken.js';
import { User } from '../src/models/User.js';
import {
  sendPasswordChangedEmail,
  sendPasswordResetOtpEmail,
  sendVerificationOtpEmail,
} from '../src/services/email.service.js';
import {
  clearTestDB,
  extractRefreshCookie,
  startTestDB,
  stopTestDB,
} from './setup.js';

let app;

beforeAll(async () => {
  app = await startTestDB();
});

afterEach(async () => {
  await clearTestDB();
  vi.clearAllMocks();
});

afterAll(async () => {
  await stopTestDB();
});

const candidatePayload = {
  name: 'Aarav Sharma',
  email: 'aarav.sharma@gmail.com',
  password: 'Password123!',
  role: 'candidate',
};

async function registerAndGetOtp(payload = candidatePayload) {
  const res = await request(app).post('/api/auth/register').send(payload);
  expect(res.status).toBe(201);
  expect(res.body.requiresVerification).toBe(true);
  expect(res.body.accessToken).toBeUndefined();
  expect(extractRefreshCookie(res)).toBeNull();
  const lastCall = sendVerificationOtpEmail.mock.calls.at(-1);
  expect(lastCall).toBeTruthy();
  return { res, code: lastCall[0].code };
}

async function registerAndVerify(payload = candidatePayload) {
  const { code } = await registerAndGetOtp(payload);
  const verifyRes = await request(app).post('/api/auth/verify-email').send({
    email: payload.email,
    code,
  });
  expect(verifyRes.status).toBe(200);
  expect(verifyRes.body.accessToken).toBeTruthy();
  return verifyRes;
}

describe('Phase 8A — Registration, Gmail-only, Strong Password & Email OTP', () => {
  it('rejects non-Gmail addresses on registration', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...candidatePayload, email: 'aarav@outlook.com' });

    expect(res.status).toBe(400);
    expect(res.body.details.some((d) => d.message.includes('@gmail.com'))).toBe(true);
    expect(sendVerificationOtpEmail).not.toHaveBeenCalled();
  });

  it('rejects weak passwords missing uppercase, lowercase, number, special char, or out of 8-64 range', async () => {
    const weakCases = [
      'Short1!',
      'alllowercase1!',
      'ALLUPPERCASE1!',
      'NoNumbersHere!',
      'NoSpecialChar1',
      `A1!${'a'.repeat(65)}`, // > 64 chars
    ];

    for (const password of weakCases) {
      const res = await request(app)
        .post('/api/auth/register')
        .send({ ...candidatePayload, password });
      expect(res.status).toBe(400);
    }
    expect(sendVerificationOtpEmail).not.toHaveBeenCalled();
  });

  it('stores bcrypt password & hashed OTP, blocks login until verified, then issues tokens on verify', async () => {
    const { code } = await registerAndGetOtp();

    // Password is bcrypt hashed & user starts unverified
    const storedUser = await User.findOne({ email: candidatePayload.email }).select(
      '+passwordHash'
    );
    expect(storedUser.isVerified).toBe(false);
    expect(storedUser.passwordHash).not.toBe(candidatePayload.password);
    expect(storedUser.passwordHash.startsWith('$2')).toBe(true);

    // OTP is stored HASHED (never plaintext code) with purpose verify_email
    const otpDoc = await EmailOtp.findOne({
      email: candidatePayload.email,
      purpose: 'verify_email',
    });
    expect(otpDoc).toBeTruthy();
    expect(otpDoc.codeHash).not.toBe(code);
    expect(otpDoc.codeHash).toHaveLength(64); // SHA-256 hex

    // Login blocked until Gmail is verified
    const blockedLogin = await request(app).post('/api/auth/login').send({
      email: candidatePayload.email,
      password: candidatePayload.password,
    });
    expect(blockedLogin.status).toBe(403);
    expect(blockedLogin.body.requiresVerification).toBe(true);

    // Wrong purpose (reset-password) rejects the verify_email OTP
    const wrongPurpose = await request(app).post('/api/auth/reset-password').send({
      email: candidatePayload.email,
      code,
      newPassword: 'NewPassword123!',
    });
    expect(wrongPurpose.status).toBe(400);

    // Correct OTP verifies email & sets httpOnly refresh cookie
    const verified = await request(app).post('/api/auth/verify-email').send({
      email: candidatePayload.email,
      code,
    });
    expect(verified.status).toBe(200);
    expect(verified.body.accessToken).toBeTruthy();
    expect(verified.body.user.isVerified).toBe(true);

    const cookie = extractRefreshCookie(verified);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Path=/api/auth');

    // OTP is single-use: re-using fails
    const reuse = await request(app).post('/api/auth/verify-email').send({
      email: candidatePayload.email,
      code,
    });
    expect(reuse.status).toBe(200);
    expect(reuse.body.alreadyVerified).toBe(true);
  });

  it('rejects duplicate email registration with 409', async () => {
    await registerAndVerify();
    const res = await request(app).post('/api/auth/register').send(candidatePayload);
    expect(res.status).toBe(409);
  });

  it('invalidates OTP after 5 failed attempts and rejects expired OTPs', async () => {
    const { code } = await registerAndGetOtp();
    const wrongCode = code === '000000' ? '111111' : '000000';

    for (let i = 1; i <= 4; i += 1) {
      const fail = await request(app).post('/api/auth/verify-email').send({
        email: candidatePayload.email,
        code: wrongCode,
      });
      expect(fail.status).toBe(400);
    }

    // 5th failed attempt locks & invalidates the OTP
    const locked = await request(app).post('/api/auth/verify-email').send({
      email: candidatePayload.email,
      code: wrongCode,
    });
    expect(locked.status).toBe(429);

    // Even the correct code is now rejected
    const afterLock = await request(app).post('/api/auth/verify-email').send({
      email: candidatePayload.email,
      code,
    });
    expect(afterLock.status).toBe(400);

    // Verify expired OTP is rejected
    await EmailOtp.updateMany({}, { $set: { createdAt: new Date(Date.now() - 120000) } });
    const resendRes = await request(app)
      .post('/api/auth/resend-verification')
      .send({ email: candidatePayload.email });
    expect(resendRes.status).toBe(200);
    const freshCode = sendVerificationOtpEmail.mock.calls.at(-1)[0].code;

    await EmailOtp.updateMany(
      { usedAt: null, invalidatedAt: null },
      { $set: { expiresAt: new Date(Date.now() - 1000) } }
    );
    const expiredRes = await request(app).post('/api/auth/verify-email').send({
      email: candidatePayload.email,
      code: freshCode,
    });
    expect(expiredRes.status).toBe(400);
    expect(expiredRes.body.error.toLowerCase()).toContain('expired');
  });

  it('enforces resend cooldown with generic anti-enumeration response', async () => {
    await registerAndGetOtp();
    expect(sendVerificationOtpEmail).toHaveBeenCalledTimes(1);

    // Immediate resend returns same 200 generic message but does NOT send a second email
    const r1 = await request(app)
      .post('/api/auth/resend-verification')
      .send({ email: candidatePayload.email });
    const rUnknown = await request(app)
      .post('/api/auth/resend-verification')
      .send({ email: 'unknown.person@gmail.com' });

    expect(r1.status).toBe(200);
    expect(rUnknown.status).toBe(200);
    expect(r1.body.message).toBe(rUnknown.body.message);
    expect(sendVerificationOtpEmail).toHaveBeenCalledTimes(1);
  });
});

describe('Phase 8B — Forgot Password, Session Revocation & Confirmation Email', () => {
  it('returns identical response for existing and non-existing Gmail addresses', async () => {
    await registerAndVerify();

    const existing = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: candidatePayload.email });
    const missing = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'nobody.here@gmail.com' });

    expect(existing.status).toBe(200);
    expect(missing.status).toBe(200);
    expect(existing.body.message).toBe(missing.body.message);
    expect(sendPasswordResetOtpEmail).toHaveBeenCalledTimes(1);
  });

  it('resets password with single-use OTP, revokes all sessions, and sends confirmation email', async () => {
    const reg = await registerAndVerify();
    const session1Cookie = extractRefreshCookie(reg);

    // Log in on a second device to create a second active refresh session
    const login2 = await request(app).post('/api/auth/login').send({
      email: candidatePayload.email,
      password: candidatePayload.password,
    });
    const session2Cookie = extractRefreshCookie(login2);
    expect(await RefreshToken.countDocuments({ revokedAt: null })).toBe(2);

    // Request password reset OTP
    await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: candidatePayload.email });
    const resetCode = sendPasswordResetOtpEmail.mock.calls.at(-1)[0].code;

    // Reset OTP must NOT work on verify-email endpoint (purpose separation)
    const crossPurpose = await request(app).post('/api/auth/verify-email').send({
      email: candidatePayload.email,
      code: resetCode,
    });
    expect(crossPurpose.body.alreadyVerified).toBe(true);

    // Reset password with valid reset OTP
    const newPassword = 'BrandNewPassword9!';
    const resetRes = await request(app).post('/api/auth/reset-password').send({
      email: candidatePayload.email,
      code: resetCode,
      newPassword,
    });
    expect(resetRes.status).toBe(200);

    // Single-use: reusing the reset OTP fails
    const reuseReset = await request(app).post('/api/auth/reset-password').send({
      email: candidatePayload.email,
      code: resetCode,
      newPassword: 'AnotherPassword9!',
    });
    expect(reuseReset.status).toBe(400);

    // ALL previous refresh sessions are revoked
    expect(await RefreshToken.countDocuments({ revokedAt: null })).toBe(0);
    expect(
      (await request(app).post('/api/auth/refresh').set('Cookie', [session1Cookie])).status
    ).toBe(401);
    expect(
      (await request(app).post('/api/auth/refresh').set('Cookie', [session2Cookie])).status
    ).toBe(401);

    // Confirmation email sent via Brevo
    expect(sendPasswordChangedEmail).toHaveBeenCalledTimes(1);
    expect(sendPasswordChangedEmail.mock.calls[0][0].to).toBe(candidatePayload.email);

    // Old password fails, new password works
    expect(
      (
        await request(app)
          .post('/api/auth/login')
          .send({ email: candidatePayload.email, password: candidatePayload.password })
      ).status
    ).toBe(401);
    expect(
      (
        await request(app)
          .post('/api/auth/login')
          .send({ email: candidatePayload.email, password: newPassword })
      ).status
    ).toBe(200);
  });
});

describe('Auth Session Mechanics (existing regression suite)', () => {
  it('rotates refresh token and detects reuse of revoked token', async () => {
    const reg = await registerAndVerify();
    const firstCookie = extractRefreshCookie(reg);

    const refreshed = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', [firstCookie]);
    expect(refreshed.status).toBe(200);
    const secondCookie = extractRefreshCookie(refreshed);
    expect(secondCookie).not.toBe(firstCookie);

    const reused = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', [firstCookie]);
    expect(reused.status).toBe(401);

    const afterReuse = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', [secondCookie]);
    expect(afterReuse.status).toBe(401);
  });

  it('revokes refresh session on logout and clears cookie', async () => {
    const reg = await registerAndVerify();
    const cookie = extractRefreshCookie(reg);

    const out = await request(app).post('/api/auth/logout').set('Cookie', [cookie]);
    expect(out.status).toBe(200);
    expect(extractRefreshCookie(out)).toMatch(/tl_refresh_token=;|Max-Age=0|Expires=Thu, 01 Jan 1970/);
    expect((await request(app).post('/api/auth/refresh').set('Cookie', [cookie])).status).toBe(401);
  });

  it('rejects refresh token used as Bearer access token and expired access tokens', async () => {
    const reg = await registerAndVerify();
    const rawRefresh = extractRefreshCookie(reg).split(';')[0].split('=')[1];

    expect(
      (await request(app).get('/api/auth/me').set('Authorization', `Bearer ${rawRefresh}`)).status
    ).toBe(401);

    const expired = jwt.sign(
      { sub: reg.body.user.id, role: 'candidate', type: 'access' },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: -10 }
    );
    expect(
      (await request(app).get('/api/auth/me').set('Authorization', `Bearer ${expired}`)).status
    ).toBe(401);
  });
});
