import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { RefreshToken } from '../src/models/RefreshToken.js';
import { User } from '../src/models/User.js';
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
});

afterAll(async () => {
  await stopTestDB();
});

describe('Auth API', () => {
  const candidatePayload = {
    name: 'Aarav Sharma',
    email: 'aarav@example.com',
    password: 'Password123',
    role: 'candidate',
  };

  it('registers a user, hashes password, and sets httpOnly refresh cookie', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send(candidatePayload);

    expect(res.status).toBe(201);
    expect(res.body.accessToken).toBeTruthy();
    expect(res.body.user).toMatchObject({
      name: candidatePayload.name,
      email: candidatePayload.email,
      role: 'candidate',
    });
    expect(res.body.user.passwordHash).toBeUndefined();

    const cookie = extractRefreshCookie(res);
    expect(cookie).toBeTruthy();
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('Path=/api/auth');

    const storedUser = await User.findOne({ email: candidatePayload.email }).select(
      '+passwordHash'
    );
    expect(storedUser.passwordHash).not.toBe(candidatePayload.password);
    expect(await RefreshToken.countDocuments({ userId: storedUser._id })).toBe(1);
  });

  it('rejects duplicate email registration with 409', async () => {
    await request(app).post('/api/auth/register').send(candidatePayload);
    const res = await request(app)
      .post('/api/auth/register')
      .send(candidatePayload);

    expect(res.status).toBe(409);
  });

  it('validates input with Zod and rejects weak password', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: 'short',
      role: 'admin',
    });

    expect(res.status).toBe(400);
    expect(res.body.details.length).toBeGreaterThanOrEqual(3);
  });

  it('logs in with valid credentials and rejects wrong password', async () => {
    await request(app).post('/api/auth/register').send(candidatePayload);

    const bad = await request(app).post('/api/auth/login').send({
      email: candidatePayload.email,
      password: 'WrongPassword1',
    });
    expect(bad.status).toBe(401);

    const ok = await request(app).post('/api/auth/login').send({
      email: candidatePayload.email.toUpperCase(),
      password: candidatePayload.password,
    });
    expect(ok.status).toBe(200);
    expect(ok.body.accessToken).toBeTruthy();
    expect(extractRefreshCookie(ok)).toBeTruthy();
  });

  it('rotates refresh token and detects reuse of revoked token', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send(candidatePayload);
    const firstCookie = extractRefreshCookie(reg);

    // First refresh succeeds and issues a new cookie
    const refreshed = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', [firstCookie]);

    expect(refreshed.status).toBe(200);
    expect(refreshed.body.accessToken).toBeTruthy();
    const secondCookie = extractRefreshCookie(refreshed);
    expect(secondCookie).toBeTruthy();
    expect(secondCookie).not.toBe(firstCookie);

    // Reusing the old cookie triggers reuse detection and revokes all sessions
    const reused = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', [firstCookie]);
    expect(reused.status).toBe(401);

    // Even the newer cookie is now revoked
    const afterReuse = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', [secondCookie]);
    expect(afterReuse.status).toBe(401);
  });

  it('revokes refresh session on logout and clears cookie', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send(candidatePayload);
    const cookie = extractRefreshCookie(reg);

    const out = await request(app)
      .post('/api/auth/logout')
      .set('Cookie', [cookie]);
    expect(out.status).toBe(200);

    const cleared = extractRefreshCookie(out);
    expect(cleared).toMatch(/tl_refresh_token=;|Max-Age=0|Expires=Thu, 01 Jan 1970/);

    const afterLogout = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', [cookie]);
    expect(afterLogout.status).toBe(401);
  });

  it('rejects a refresh token used as a Bearer access token', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send(candidatePayload);
    const cookie = extractRefreshCookie(reg);
    const rawRefresh = cookie.split(';')[0].split('=')[1];

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${rawRefresh}`);

    expect(res.status).toBe(401);
  });

  it('rejects expired access tokens', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send(candidatePayload);

    const expired = jwt.sign(
      { sub: reg.body.user.id, role: 'candidate', type: 'access' },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: -10 }
    );

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expired}`);

    expect(res.status).toBe(401);
  });
});
