import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { User } from '../src/models/User.js';
import { clearTestDB, startTestDB, stopTestDB } from './setup.js';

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

async function registerUser(email, role) {
  const res = await request(app).post('/api/auth/register').send({
    name: `${role} user`,
    email,
    password: 'Password123',
    role,
  });
  return { user: res.body.user, token: res.body.accessToken };
}

describe('RBAC and Ownership Middleware', () => {
  it('blocks unauthenticated requests with 401', async () => {
    const r1 = await request(app).get('/api/auth/me');
    const r2 = await request(app).get('/api/protected/candidate');
    const r3 = await request(app).get('/api/protected/recruiter');

    expect(r1.status).toBe(401);
    expect(r2.status).toBe(401);
    expect(r3.status).toBe(401);
  });

  it('allows candidate on candidate route and blocks recruiter with 403', async () => {
    const candidate = await registerUser('cand@example.com', 'candidate');
    const recruiter = await registerUser('rec@example.com', 'recruiter');

    const ok = await request(app)
      .get('/api/protected/candidate')
      .set('Authorization', `Bearer ${candidate.token}`);
    expect(ok.status).toBe(200);

    const forbidden = await request(app)
      .get('/api/protected/candidate')
      .set('Authorization', `Bearer ${recruiter.token}`);
    expect(forbidden.status).toBe(403);
  });

  it('allows recruiter on recruiter route and blocks candidate with 403', async () => {
    const candidate = await registerUser('cand@example.com', 'candidate');
    const recruiter = await registerUser('rec@example.com', 'recruiter');

    const ok = await request(app)
      .get('/api/protected/recruiter')
      .set('Authorization', `Bearer ${recruiter.token}`);
    expect(ok.status).toBe(200);

    const forbidden = await request(app)
      .get('/api/protected/recruiter')
      .set('Authorization', `Bearer ${candidate.token}`);
    expect(forbidden.status).toBe(403);
  });

  it('enforces ownership on self-scoped routes', async () => {
    const alice = await registerUser('alice@example.com', 'candidate');
    const bob = await registerUser('bob@example.com', 'candidate');

    const own = await request(app)
      .get(`/api/protected/users/${alice.user.id}`)
      .set('Authorization', `Bearer ${alice.token}`);
    expect(own.status).toBe(200);

    const other = await request(app)
      .get(`/api/protected/users/${bob.user.id}`)
      .set('Authorization', `Bearer ${alice.token}`);
    expect(other.status).toBe(403);
  });

  it('rejects valid JWT if the user account was deleted', async () => {
    const alice = await registerUser('alice@example.com', 'candidate');
    await User.findByIdAndDelete(alice.user.id);

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${alice.token}`);
    expect(res.status).toBe(401);
  });
});
