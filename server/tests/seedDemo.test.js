import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../src/services/ml.client.js', () => ({
  parseResumeWithML: vi.fn(),
  computeMatchWithML: vi.fn(),
}));

import { Job } from '../src/models/Job.js';
import { User } from '../src/models/User.js';
import { DEMO_RECRUITERS, seedDemoData } from '../src/scripts/seedDemoJobs.js';
import { computeMatchWithML, parseResumeWithML } from '../src/services/ml.client.js';
import { clearTestDB, createVerifiedUser, startTestDB, stopTestDB } from './setup.js';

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

describe('Phase 9 — Idempotent Demo Seed Script', () => {
  it('requires DEMO_PASSWORD (min 8 chars)', async () => {
    await expect(seedDemoData({ password: '' })).rejects.toThrow('DEMO_PASSWORD');
    await expect(seedDemoData({ password: 'short' })).rejects.toThrow('DEMO_PASSWORD');
  });

  it('creates 4 verified recruiters and 12 open [DEMO] jobs, with zero duplicates on re-run', async () => {
    const first = await seedDemoData({ password: 'DemoSeedPassword1!' });
    expect(first.recruiters).toEqual({ total: 4, created: 4, updated: 0 });
    expect(first.jobs).toEqual({ total: 12, created: 12, updated: 0 });

    const second = await seedDemoData({ password: 'DemoSeedPassword1!' });
    expect(second.recruiters).toEqual({ total: 4, created: 0, updated: 4 });
    expect(second.jobs).toEqual({ total: 12, created: 0, updated: 12 });

    expect(await User.countDocuments({ role: 'recruiter' })).toBe(4);
    expect(await Job.countDocuments({ status: 'open' })).toBe(12);

    const recruiters = await User.find({ role: 'recruiter' });
    for (const r of recruiters) {
      expect(r.isVerified).toBe(true);
      expect(r.email.endsWith('@gmail.com')).toBe(true);
    }

    const allJobs = await Job.find({ status: 'open' });
    for (const j of allJobs) {
      expect(j.title).toContain('[DEMO]');
      expect(j.description.toLowerCase()).toContain('demo');
      expect(j.requiredSkills.length).toBeGreaterThanOrEqual(1);
      expect(j.location.length).toBeGreaterThan(0);
      expect(j.employmentType).toBeTruthy();
      expect(j.minYearsExperience).toBeGreaterThanOrEqual(0);
    }

    // Confirm demo recruiter can sign in using DEMO_PASSWORD
    const loginRes = await request(app).post('/api/auth/login').send({
      email: DEMO_RECRUITERS[0].email,
      password: 'DemoSeedPassword1!',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.accessToken).toBeTruthy();
  });

  it('lets a newly registered verified candidate browse seeded demo jobs, upload a resume, and apply', async () => {
    await seedDemoData({ password: 'DemoSeedPassword1!' });

    const cand = await createVerifiedUser({
      email: 'fresh.candidate@gmail.com',
      role: 'candidate',
      name: 'Fresh Candidate',
    });

    // Candidate can browse all 12 open demo jobs (9 on page 1, 3 on page 2)
    const p1 = await request(app).get('/api/jobs?page=1&limit=9');
    const p2 = await request(app).get('/api/jobs?page=2&limit=9');
    expect(p1.status).toBe(200);
    expect(p1.body.pagination.total).toBe(12);
    expect(p1.body.items).toHaveLength(9);
    expect(p2.body.items).toHaveLength(3);

    // Upload resume (PDF stub, ML parser mocked)
    parseResumeWithML.mockResolvedValueOnce({
      fileType: 'pdf',
      pageCount: 1,
      extractedText: 'React, JavaScript, Node.js, MongoDB, Express',
      summary: 'CS fresher',
      skills: ['javascript', 'react', 'node.js', 'express', 'mongodb'],
      yearsOfExperience: 0,
      education: [{ degree: 'B.Tech CS', institution: 'Demo Univ', year: '2026' }],
      experience: [],
      projects: [{ title: 'ShopApp', description: 'MERN store', technologies: ['react', 'node.js'] }],
      warnings: [],
    });

    const upload = await request(app)
      .post('/api/profile/resume')
      .set('Authorization', `Bearer ${cand.token}`)
      .attach('resume', Buffer.from('%PDF-1.4 fake test pdf bytes'), {
        filename: 'fresher.pdf',
        contentType: 'application/pdf',
      });
    expect(upload.status).toBe(200);

    // Apply to a seeded [DEMO] job
    const demoJob = p1.body.items[0];
    computeMatchWithML.mockResolvedValueOnce({
      totalScore: 84.5,
      components: {
        skillOverlap: { score: 80, weight: 0.5, weighted: 40, matchedCount: 4, requiredCount: 5 },
        semanticSimilarity: { score: 84, weight: 0.35, weighted: 29.4, rawCosine: 0.84 },
        experienceFit: { score: 100, weight: 0.15, weighted: 15, candidateYears: 0, minRequiredYears: 0 },
      },
      matchedSkills: ['javascript', 'react', 'node.js', 'mongodb'],
      missingSkills: ['docker'],
      reasons: ['Matched 4 of 5 required skills (80%)'],
      modelName: 'BAAI/bge-small-en-v1.5',
      weightsVersion: '1.0.0',
      candidateEmbedding: [0.1, 0.2],
      jobEmbedding: [0.1, 0.2],
    });

    const applyRes = await request(app)
      .post(`/api/jobs/${demoJob.id}/apply`)
      .set('Authorization', `Bearer ${cand.token}`)
      .send({ coverNote: 'Applying to demo job after resume upload' });

    expect(applyRes.status).toBe(201);
    expect(applyRes.body.application.status).toBe('Applied');
    expect(applyRes.body.application.matchSnapshot.totalScore).toBe(84.5);
  });
});
