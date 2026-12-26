import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../src/services/ml.client.js', () => ({
  parseResumeWithML: vi.fn(),
  computeMatchWithML: vi.fn(),
}));

import { Application } from '../src/models/Application.js';
import { CandidateProfile } from '../src/models/CandidateProfile.js';
import { computeMatchWithML } from '../src/services/ml.client.js';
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

async function registerUser(email, role, name = `${role} user`) {
  return createVerifiedUser({ email, role, name });
}

async function createJob(token, overrides = {}) {
  const res = await request(app)
    .post('/api/jobs')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: 'Full-Stack Developer',
      company: 'TalentLens',
      location: 'Remote',
      workMode: 'remote',
      employmentType: 'full-time',
      description: 'Build transparent hiring APIs and React dashboards with MongoDB.',
      requiredSkills: ['javascript', 'react', 'node.js', 'docker'],
      minYearsExperience: 2,
      status: 'open',
      ...overrides,
    });
  return res.body.job;
}

const makeScore = (totalScore, matched = ['javascript', 'react'], missing = ['node.js', 'docker']) => ({
  totalScore,
  components: {
    skillOverlap: {
      score: (matched.length / (matched.length + missing.length)) * 100,
      weight: 0.5,
      weighted: ((matched.length / (matched.length + missing.length)) * 100) * 0.5,
      matchedCount: matched.length,
      requiredCount: matched.length + missing.length,
    },
    semanticSimilarity: {
      score: 70,
      weight: 0.35,
      weighted: 24.5,
      rawCosine: 0.7,
    },
    experienceFit: {
      score: 50,
      weight: 0.15,
      weighted: 7.5,
      candidateYears: 1,
      minRequiredYears: 2,
    },
  },
  matchedSkills: matched,
  missingSkills: missing,
  reasons: [
    `Matched ${matched.length} of ${matched.length + missing.length} required skills`,
    'Moderate semantic alignment with job description (cosine 0.70)',
    '1 yrs experience vs 2 yrs required (50% fit)',
  ],
  modelName: 'BAAI/bge-small-en-v1.5',
  weightsVersion: '1.0.0',
  candidateEmbedding: [0.1, 0.2, 0.3],
  jobEmbedding: [0.2, 0.3, 0.4],
});

describe('Matching, Apply Snapshot & Ranked Applicants API', () => {
  it('stores matchSnapshot on apply, never auto-rejects low scores, and prevents duplicate apply', async () => {
    const rec = await registerUser('rec@example.com', 'recruiter');
    const cand = await registerUser('cand@example.com', 'candidate');
    const job = await createJob(rec.token);

    // Without profile -> 400
    const noProf = await request(app)
      .post(`/api/jobs/${job.id}/apply`)
      .set('Authorization', `Bearer ${cand.token}`);
    expect(noProf.status).toBe(400);

    await CandidateProfile.create({
      userId: cand.user.id,
      headline: 'CS Student',
      skills: ['html'],
      yearsOfExperience: 0,
      education: [{ degree: 'B.Tech', institution: 'Private College', year: '2026' }],
      resumeExtractedText: 'TOP SECRET RESUME TEXT',
    });

    // Even a very low score (12.5) MUST stay "Applied" (never auto-rejected)
    computeMatchWithML.mockResolvedValueOnce(makeScore(12.5, [], ['javascript', 'react', 'node.js', 'docker']));

    const applyRes = await request(app)
      .post(`/api/jobs/${job.id}/apply`)
      .set('Authorization', `Bearer ${cand.token}`)
      .send({ coverNote: 'Excited to learn and contribute!' });

    expect(applyRes.status).toBe(201);
    expect(applyRes.body.application.status).toBe('Applied');
    expect(applyRes.body.application.matchSnapshot.totalScore).toBe(12.5);
    expect(applyRes.body.application.matchSnapshot.trigger).toBe('apply');
    expect(applyRes.body.application.matchSnapshot.computedAt).toBeTruthy();
    expect(applyRes.body.application.statusHistory).toHaveLength(1);

    // Duplicate apply -> 409
    const dup = await request(app)
      .post(`/api/jobs/${job.id}/apply`)
      .set('Authorization', `Bearer ${cand.token}`);
    expect(dup.status).toBe(409);
  });

  it('ranks applicants descending, hides resumeExtractedText & embeddings, and enforces ownership', async () => {
    const owner = await registerUser('owner@example.com', 'recruiter');
    const otherRec = await registerUser('other@example.com', 'recruiter');
    const lowCand = await registerUser('low@example.com', 'candidate', 'Low Scorer');
    const highCand = await registerUser('high@example.com', 'candidate', 'High Scorer');
    const job = await createJob(owner.token);

    await CandidateProfile.create({
      userId: lowCand.user.id,
      skills: ['html'],
      yearsOfExperience: 0,
      resumeExtractedText: 'LOW PRIVATE TEXT',
    });
    await CandidateProfile.create({
      userId: highCand.user.id,
      skills: ['javascript', 'react', 'node.js', 'docker'],
      yearsOfExperience: 3,
      resumeExtractedText: 'HIGH PRIVATE TEXT',
    });

    computeMatchWithML.mockResolvedValueOnce(makeScore(38.0, ['javascript'], ['react', 'node.js', 'docker']));
    await request(app)
      .post(`/api/jobs/${job.id}/apply`)
      .set('Authorization', `Bearer ${lowCand.token}`);

    computeMatchWithML.mockResolvedValueOnce(makeScore(92.4, ['javascript', 'react', 'node.js', 'docker'], []));
    await request(app)
      .post(`/api/jobs/${job.id}/apply`)
      .set('Authorization', `Bearer ${highCand.token}`);

    // Non-owner recruiter blocked with 403
    const forbiddenRec = await request(app)
      .get(`/api/jobs/${job.id}/applicants`)
      .set('Authorization', `Bearer ${otherRec.token}`);
    expect(forbiddenRec.status).toBe(403);

    // Candidate blocked with 403
    const forbiddenCand = await request(app)
      .get(`/api/jobs/${job.id}/applicants`)
      .set('Authorization', `Bearer ${highCand.token}`);
    expect(forbiddenCand.status).toBe(403);

    // Owner receives ranked list without private extracted text or embeddings
    const ranked = await request(app)
      .get(`/api/jobs/${job.id}/applicants`)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(ranked.status).toBe(200);
    expect(ranked.body.items).toHaveLength(2);
    expect(ranked.body.items[0].candidate.name).toBe('High Scorer');
    expect(ranked.body.items[0].matchSnapshot.totalScore).toBe(92.4);
    expect(ranked.body.items[1].candidate.name).toBe('Low Scorer');
    expect(ranked.body.items[1].matchSnapshot.totalScore).toBe(38.0);

    for (const item of ranked.body.items) {
      expect(item.profile.resumeExtractedText).toBeUndefined();
      expect(item.profile.embedding).toBeUndefined();
    }
  });

  it('allows owning recruiter to re-score an application and updates trigger & computedAt', async () => {
    const owner = await registerUser('owner@example.com', 'recruiter');
    const otherRec = await registerUser('other@example.com', 'recruiter');
    const cand = await registerUser('cand@example.com', 'candidate');
    const job = await createJob(owner.token);

    await CandidateProfile.create({
      userId: cand.user.id,
      skills: ['javascript'],
      yearsOfExperience: 1,
    });

    computeMatchWithML.mockResolvedValueOnce(makeScore(52.0));
    const applyRes = await request(app)
      .post(`/api/jobs/${job.id}/apply`)
      .set('Authorization', `Bearer ${cand.token}`);
    const appId = applyRes.body.application.id;
    const firstComputedAt = applyRes.body.application.matchSnapshot.computedAt;

    // Non-owner blocked
    expect(
      (
        await request(app)
          .post(`/api/applications/${appId}/rescore`)
          .set('Authorization', `Bearer ${otherRec.token}`)
      ).status
    ).toBe(403);

    // Owner triggers Re-score after candidate improves profile
    computeMatchWithML.mockResolvedValueOnce(makeScore(86.5, ['javascript', 'react', 'node.js'], ['docker']));
    const rescoreRes = await request(app)
      .post(`/api/applications/${appId}/rescore`)
      .set('Authorization', `Bearer ${owner.token}`);

    expect(rescoreRes.status).toBe(200);
    expect(rescoreRes.body.application.matchSnapshot.totalScore).toBe(86.5);
    expect(rescoreRes.body.application.matchSnapshot.trigger).toBe('rescore');
    expect(
      new Date(rescoreRes.body.application.matchSnapshot.computedAt).getTime()
    ).toBeGreaterThanOrEqual(new Date(firstComputedAt).getTime());
  });

  it('returns live match preview without creating an application and hides recruiterNotes on /mine', async () => {
    const rec = await registerUser('rec@example.com', 'recruiter');
    const cand = await registerUser('cand@example.com', 'candidate');
    const job = await createJob(rec.token);

    await CandidateProfile.create({
      userId: cand.user.id,
      skills: ['javascript', 'react'],
      yearsOfExperience: 1,
    });

    computeMatchWithML.mockResolvedValueOnce(makeScore(65.0));
    const preview = await request(app)
      .get(`/api/jobs/${job.id}/match-preview`)
      .set('Authorization', `Bearer ${cand.token}`);

    expect(preview.status).toBe(200);
    expect(preview.body.hasProfile).toBe(true);
    expect(preview.body.match.totalScore).toBe(65.0);
    expect(await Application.countDocuments({ jobId: job.id })).toBe(0);

    computeMatchWithML.mockResolvedValueOnce(makeScore(65.0));
    const applied = await request(app)
      .post(`/api/jobs/${job.id}/apply`)
      .set('Authorization', `Bearer ${cand.token}`);
    await Application.updateOne(
      { _id: applied.body.application.id },
      { $set: { recruiterNotes: 'Internal private note' } }
    );

    const mine = await request(app)
      .get('/api/applications/mine')
      .set('Authorization', `Bearer ${cand.token}`);
    expect(mine.status).toBe(200);
    expect(mine.body.items).toHaveLength(1);
    expect(mine.body.items[0].recruiterNotes).toBeUndefined();
    expect(mine.body.items[0].job.title).toBe('Full-Stack Developer');
  });
});
