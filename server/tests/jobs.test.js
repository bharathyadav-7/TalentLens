import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { clearTestDB, createVerifiedUser, startTestDB, stopTestDB } from './setup.js';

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

async function registerUser(email, role, name = `${role} user`) {
  return createVerifiedUser({ email, role, name });
}

const sampleJob = (overrides = {}) => ({
  title: 'Full-Stack Developer',
  company: 'TalentLens Labs',
  location: 'Bengaluru',
  workMode: 'hybrid',
  employmentType: 'full-time',
  salaryRange: { min: 800000, max: 1400000, currency: 'INR' },
  description:
    'Build explainable recruitment APIs and glassmorphism React interfaces with Node.js and MongoDB.',
  requiredSkills: ['JavaScript', 'React', 'Node.js', ' react '],
  niceToHaveSkills: ['Docker'],
  minYearsExperience: 1,
  status: 'open',
  ...overrides,
});

describe('Jobs API', () => {
  it('allows recruiter to create job and normalizes/deduplicates skills', async () => {
    const recruiter = await registerUser('rec@example.com', 'recruiter');
    const res = await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${recruiter.token}`)
      .send(sampleJob());

    expect(res.status).toBe(201);
    expect(res.body.job.title).toBe('Full-Stack Developer');
    expect(res.body.job.requiredSkills).toEqual(['javascript', 'react', 'node.js']);
    expect(res.body.job.niceToHaveSkills).toEqual(['docker']);
    expect(res.body.job.recruiterId).toBe(recruiter.user.id);
    expect(res.body.job.embedding).toBeUndefined();
  });

  it('blocks candidate and unauthenticated users from creating jobs', async () => {
    const candidate = await registerUser('cand@example.com', 'candidate');

    const unauth = await request(app).post('/api/jobs').send(sampleJob());
    expect(unauth.status).toBe(401);

    const forbidden = await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${candidate.token}`)
      .send(sampleJob());
    expect(forbidden.status).toBe(403);
  });

  it('validates salary range and required skills', async () => {
    const recruiter = await registerUser('rec@example.com', 'recruiter');
    const res = await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${recruiter.token}`)
      .send(
        sampleJob({
          requiredSkills: [],
          salaryRange: { min: 1000, max: 500, currency: 'INR' },
        })
      );

    expect(res.status).toBe(400);
    expect(res.body.details.length).toBeGreaterThanOrEqual(2);
  });

  it('enforces ownership on edit, close, reopen, delete, and draft visibility', async () => {
    const owner = await registerUser('owner@example.com', 'recruiter');
    const other = await registerUser('other@example.com', 'recruiter');

    const created = await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${owner.token}`)
      .send(sampleJob({ status: 'draft' }));
    const jobId = created.body.job.id;

    // Non-owner cannot view draft job
    const hiddenView = await request(app)
      .get(`/api/jobs/${jobId}`)
      .set('Authorization', `Bearer ${other.token}`);
    expect(hiddenView.status).toBe(404);

    // Owner CAN view own draft job
    const ownerView = await request(app)
      .get(`/api/jobs/${jobId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(ownerView.status).toBe(200);
    expect(ownerView.body.isOwner).toBe(true);

    // Non-owner blocked from editing/closing/reopening/deleting
    expect(
      (
        await request(app)
          .put(`/api/jobs/${jobId}`)
          .set('Authorization', `Bearer ${other.token}`)
          .send({ title: 'Hijacked Title' })
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .patch(`/api/jobs/${jobId}/close`)
          .set('Authorization', `Bearer ${other.token}`)
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .patch(`/api/jobs/${jobId}/reopen`)
          .set('Authorization', `Bearer ${other.token}`)
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .delete(`/api/jobs/${jobId}`)
          .set('Authorization', `Bearer ${other.token}`)
      ).status
    ).toBe(403);

    // Owner can edit, reopen, close, and delete
    const updated = await request(app)
      .put(`/api/jobs/${jobId}`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ title: 'Senior Full-Stack Developer' });
    expect(updated.status).toBe(200);
    expect(updated.body.job.title).toBe('Senior Full-Stack Developer');

    const reopened = await request(app)
      .patch(`/api/jobs/${jobId}/reopen`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(reopened.status).toBe(200);
    expect(reopened.body.job.status).toBe('open');

    const closed = await request(app)
      .patch(`/api/jobs/${jobId}/close`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(closed.status).toBe(200);
    expect(closed.body.job.status).toBe('closed');

    const deleted = await request(app)
      .delete(`/api/jobs/${jobId}`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(deleted.status).toBe(200);
  });

  it('lists only open jobs publicly with search, filters, sorting, and pagination', async () => {
    const recruiter = await registerUser('rec@example.com', 'recruiter');

    await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${recruiter.token}`)
      .send(
        sampleJob({
          title: 'React Frontend Engineer',
          workMode: 'remote',
          employmentType: 'full-time',
          requiredSkills: ['react', 'typescript'],
          minYearsExperience: 1,
          status: 'open',
        })
      );

    await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${recruiter.token}`)
      .send(
        sampleJob({
          title: 'Python ML Intern',
          workMode: 'onsite',
          employmentType: 'internship',
          requiredSkills: ['python', 'fastapi'],
          minYearsExperience: 0,
          status: 'open',
        })
      );

    await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${recruiter.token}`)
      .send(
        sampleJob({
          title: 'Backend Architect',
          workMode: 'remote',
          employmentType: 'full-time',
          requiredSkills: ['node.js', 'mongodb'],
          minYearsExperience: 5,
          status: 'open',
        })
      );

    await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${recruiter.token}`)
      .send(sampleJob({ title: 'Secret Draft Role', status: 'draft' }));

    await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${recruiter.token}`)
      .send(sampleJob({ title: 'Old Closed Role', status: 'closed' }));

    // Only 3 open jobs returned publicly
    const allOpen = await request(app).get('/api/jobs');
    expect(allOpen.status).toBe(200);
    expect(allOpen.body.pagination.total).toBe(3);

    // Search query
    const searched = await request(app).get('/api/jobs?q=python');
    expect(searched.body.items.map((j) => j.title)).toEqual(['Python ML Intern']);

    // Filters: remote + maxExp=2
    const filtered = await request(app).get('/api/jobs?workMode=remote&maxExp=2');
    expect(filtered.body.items.map((j) => j.title)).toEqual(['React Frontend Engineer']);

    // Skill filter
    const bySkill = await request(app).get('/api/jobs?skill=mongodb');
    expect(bySkill.body.items.map((j) => j.title)).toEqual(['Backend Architect']);

    // Pagination + sort by experience ascending
    const page1 = await request(app).get('/api/jobs?sort=exp_asc&page=1&limit=2');
    expect(page1.body.items).toHaveLength(2);
    expect(page1.body.items[0].title).toBe('Python ML Intern');
    expect(page1.body.pagination).toMatchObject({
      page: 1,
      limit: 2,
      total: 3,
      totalPages: 2,
      hasNext: true,
      hasPrev: false,
    });

    const page2 = await request(app).get('/api/jobs?sort=exp_asc&page=2&limit=2');
    expect(page2.body.items).toHaveLength(1);
    expect(page2.body.pagination.hasNext).toBe(false);
    expect(page2.body.pagination.hasPrev).toBe(true);
  });

  it('returns only recruiter own jobs and accurate stats on /api/jobs/mine', async () => {
    const recA = await registerUser('a@example.com', 'recruiter');
    const recB = await registerUser('b@example.com', 'recruiter');

    await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${recA.token}`)
      .send(sampleJob({ title: 'A Open', status: 'open' }));
    await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${recA.token}`)
      .send(sampleJob({ title: 'A Closed', status: 'closed' }));
    await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${recA.token}`)
      .send(sampleJob({ title: 'A Draft', status: 'draft' }));
    await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${recB.token}`)
      .send(sampleJob({ title: 'B Open', status: 'open' }));

    const mine = await request(app)
      .get('/api/jobs/mine')
      .set('Authorization', `Bearer ${recA.token}`);

    expect(mine.status).toBe(200);
    expect(mine.body.items).toHaveLength(3);
    expect(mine.body.stats).toEqual({ total: 3, open: 1, closed: 1, draft: 1 });

    const onlyClosed = await request(app)
      .get('/api/jobs/mine?status=closed')
      .set('Authorization', `Bearer ${recA.token}`);
    expect(onlyClosed.body.items.map((j) => j.title)).toEqual(['A Closed']);
  });
});
