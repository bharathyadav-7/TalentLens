import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../src/services/ml.client.js', () => ({
  parseResumeWithML: vi.fn(),
  computeMatchWithML: vi.fn(),
}));

import { CandidateProfile } from '../src/models/CandidateProfile.js';
import { computeMatchWithML } from '../src/services/ml.client.js';
import {
  canTransitionStatus,
  getAllowedNextStages,
} from '../src/utils/statusTransitions.js';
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

async function createJob(token, title = 'Full-Stack Developer', requiredSkills = ['javascript', 'react', 'docker']) {
  const res = await request(app)
    .post('/api/jobs')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title,
      company: 'TalentLens',
      location: 'Remote',
      workMode: 'remote',
      employmentType: 'full-time',
      description: 'Build explainable AI recruitment platforms with React and Node.js.',
      requiredSkills,
      minYearsExperience: 1,
      status: 'open',
    });
  return res.body.job;
}

const mockScore = (totalScore, matched = ['javascript'], missing = ['react', 'docker']) => ({
  totalScore,
  components: {
    skillOverlap: {
      score: 50,
      weight: 0.5,
      weighted: 25,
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
      score: 100,
      weight: 0.15,
      weighted: 15,
      candidateYears: 1,
      minRequiredYears: 1,
    },
  },
  matchedSkills: matched,
  missingSkills: missing,
  reasons: ['Mocked scoring breakdown'],
  modelName: 'BAAI/bge-small-en-v1.5',
  weightsVersion: '1.0.0',
  candidateEmbedding: [0.1, 0.2],
  jobEmbedding: [0.2, 0.3],
});

describe('Status Transition Rules (unit)', () => {
  it('allows forward skips, Reject from active stages, one step back, and locks terminal stages', () => {
    expect(getAllowedNextStages('Applied')).toEqual([
      'Shortlisted',
      'Interview',
      'Offered',
      'Rejected',
    ]);
    expect(getAllowedNextStages('Shortlisted')).toEqual([
      'Applied',
      'Interview',
      'Offered',
      'Rejected',
    ]);
    expect(getAllowedNextStages('Interview')).toEqual([
      'Shortlisted',
      'Offered',
      'Rejected',
    ]);
    expect(getAllowedNextStages('Offered')).toEqual([]);
    expect(getAllowedNextStages('Rejected')).toEqual([]);

    // Cannot jump 2 steps back (Interview -> Applied)
    expect(canTransitionStatus('Interview', 'Applied')).toBe(false);
    // Cannot move out of terminal stages directly
    expect(canTransitionStatus('Offered', 'Interview')).toBe(false);
    expect(canTransitionStatus('Rejected', 'Applied')).toBe(false);
  });
});

describe('Application Pipeline, Undo, Notes & Analytics API', () => {
  it('enforces transition rules, records statusHistory, and allows single undo from terminal stages', async () => {
    const owner = await registerUser('owner@example.com', 'recruiter', 'Owner Recruiter');
    const other = await registerUser('other@example.com', 'recruiter');
    const cand = await registerUser('cand@example.com', 'candidate', 'Aarav');
    const job = await createJob(owner.token);

    await CandidateProfile.create({ userId: cand.user.id, skills: ['javascript'], yearsOfExperience: 1 });
    computeMatchWithML.mockResolvedValueOnce(mockScore(64.5));

    const applyRes = await request(app)
      .post(`/api/jobs/${job.id}/apply`)
      .set('Authorization', `Bearer ${cand.token}`);
    const appId = applyRes.body.application.id;

    // Non-owner blocked with 403
    expect(
      (
        await request(app)
          .patch(`/api/applications/${appId}/status`)
          .set('Authorization', `Bearer ${other.token}`)
          .send({ status: 'Shortlisted' })
      ).status
    ).toBe(403);

    // Candidate blocked with 403
    expect(
      (
        await request(app)
          .patch(`/api/applications/${appId}/status`)
          .set('Authorization', `Bearer ${cand.token}`)
          .send({ status: 'Shortlisted' })
      ).status
    ).toBe(403);

    // Cannot undo initial Applied state
    expect(
      (
        await request(app)
          .post(`/api/applications/${appId}/undo-status`)
          .set('Authorization', `Bearer ${owner.token}`)
      ).status
    ).toBe(400);

    // Forward skip: Applied -> Interview
    const toInterview = await request(app)
      .patch(`/api/applications/${appId}/status`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ status: 'Interview', note: 'Strong portfolio' });
    expect(toInterview.status).toBe(200);
    expect(toInterview.body.application.status).toBe('Interview');
    expect(toInterview.body.application.statusHistory).toHaveLength(2);

    // Two steps back blocked: Interview -> Applied
    const badBack = await request(app)
      .patch(`/api/applications/${appId}/status`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ status: 'Applied' });
    expect(badBack.status).toBe(400);

    // One step back allowed: Interview -> Shortlisted
    const backOne = await request(app)
      .patch(`/api/applications/${appId}/status`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ status: 'Shortlisted', note: 'Moved back to recheck task' });
    expect(backOne.status).toBe(200);
    expect(backOne.body.application.status).toBe('Shortlisted');

    // Move to terminal stage: Shortlisted -> Rejected
    const rejected = await request(app)
      .patch(`/api/applications/${appId}/status`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ status: 'Rejected' });
    expect(rejected.status).toBe(200);
    expect(rejected.body.application.status).toBe('Rejected');
    expect(rejected.body.application.allowedNextStages).toEqual([]);
    expect(rejected.body.application.canUndo).toBe(true);
    expect(rejected.body.application.undoTarget).toBe('Shortlisted');

    // Direct move out of Rejected blocked
    const leaveRejected = await request(app)
      .patch(`/api/applications/${appId}/status`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ status: 'Offered' });
    expect(leaveRejected.status).toBe(400);

    // Undo reverts Rejected -> Shortlisted and appends undo entry (never overwrites)
    const undone = await request(app)
      .post(`/api/applications/${appId}/undo-status`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(undone.status).toBe(200);
    expect(undone.body.application.status).toBe('Shortlisted');
    expect(undone.body.application.canUndo).toBe(false);
    expect(undone.body.application.statusHistory).toHaveLength(5);
    expect(undone.body.application.statusHistory[4].isUndo).toBe(true);

    // Double undo blocked
    expect(
      (
        await request(app)
          .post(`/api/applications/${appId}/undo-status`)
          .set('Authorization', `Bearer ${owner.token}`)
      ).status
    ).toBe(400);
  });

  it('saves private recruiter notes visible only to owning recruiter', async () => {
    const owner = await registerUser('owner@example.com', 'recruiter');
    const cand = await registerUser('cand@example.com', 'candidate');
    const job = await createJob(owner.token);
    await CandidateProfile.create({ userId: cand.user.id, skills: ['javascript'], yearsOfExperience: 1 });
    computeMatchWithML.mockResolvedValueOnce(mockScore(60));

    const applyRes = await request(app)
      .post(`/api/jobs/${job.id}/apply`)
      .set('Authorization', `Bearer ${cand.token}`);
    const appId = applyRes.body.application.id;

    const saved = await request(app)
      .patch(`/api/applications/${appId}/notes`)
      .set('Authorization', `Bearer ${owner.token}`)
      .send({ recruiterNotes: 'Ask about system design in round 2.' });
    expect(saved.status).toBe(200);
    expect(saved.body.recruiterNotes).toBe('Ask about system design in round 2.');

    // Owning recruiter sees note in ranked applicants list
    const recView = await request(app)
      .get(`/api/jobs/${job.id}/applicants`)
      .set('Authorization', `Bearer ${owner.token}`);
    expect(recView.body.items[0].recruiterNotes).toBe('Ask about system design in round 2.');

    // Candidate NEVER sees recruiterNotes
    const candView = await request(app)
      .get('/api/applications/mine')
      .set('Authorization', `Bearer ${cand.token}`);
    expect(candView.body.items[0].recruiterNotes).toBeUndefined();
  });

  it('aggregates applications per job, stage funnel, and top missing skills scoped to recruiter', async () => {
    const recA = await registerUser('a@example.com', 'recruiter');
    const recB = await registerUser('b@example.com', 'recruiter');
    const c1 = await registerUser('c1@example.com', 'candidate');
    const c2 = await registerUser('c2@example.com', 'candidate');
    const c3 = await registerUser('c3@example.com', 'candidate');

    const job1 = await createJob(recA.token, 'Frontend Engineer');
    const job2 = await createJob(recA.token, 'Backend Engineer');
    const jobB = await createJob(recB.token, 'Other Recruiter Role');

    for (const c of [c1, c2, c3]) {
      await CandidateProfile.create({ userId: c.user.id, skills: ['javascript'], yearsOfExperience: 1 });
    }

    // job1: 2 applicants (missing docker + kubernetes, docker + aws)
    computeMatchWithML.mockResolvedValueOnce(mockScore(70, ['javascript'], ['docker', 'kubernetes']));
    const a1 = await request(app).post(`/api/jobs/${job1.id}/apply`).set('Authorization', `Bearer ${c1.token}`);
    computeMatchWithML.mockResolvedValueOnce(mockScore(80, ['javascript'], ['docker', 'aws']));
    const a2 = await request(app).post(`/api/jobs/${job1.id}/apply`).set('Authorization', `Bearer ${c2.token}`);

    // Move a2 to Shortlisted
    await request(app)
      .patch(`/api/applications/${a2.body.application.id}/status`)
      .set('Authorization', `Bearer ${recA.token}`)
      .send({ status: 'Shortlisted' });

    // Other recruiter's job application must NOT leak into recA's analytics
    computeMatchWithML.mockResolvedValueOnce(mockScore(95, ['javascript'], ['secret-skill']));
    await request(app).post(`/api/jobs/${jobB.id}/apply`).set('Authorization', `Bearer ${c3.token}`);

    // Candidate cannot view analytics
    expect(
      (await request(app).get('/api/analytics/overview').set('Authorization', `Bearer ${c1.token}`)).status
    ).toBe(403);

    const analytics = await request(app)
      .get('/api/analytics/overview')
      .set('Authorization', `Bearer ${recA.token}`);

    expect(analytics.status).toBe(200);
    expect(analytics.body.summary).toEqual({
      totalJobs: 2,
      openJobs: 2,
      totalApplications: 2,
      avgMatchScore: 75,
      offeredCount: 0,
    });

    const j1Row = analytics.body.applicationsPerJob.find((j) => j.jobId === job1.id);
    const j2Row = analytics.body.applicationsPerJob.find((j) => j.jobId === job2.id);
    expect(j1Row.applications).toBe(2);
    expect(j1Row.avgScore).toBe(75);
    expect(j2Row.applications).toBe(0);

    const appliedCount = analytics.body.stageFunnel.find((s) => s.stage === 'Applied').count;
    const shortlistedCount = analytics.body.stageFunnel.find((s) => s.stage === 'Shortlisted').count;
    expect(appliedCount).toBe(1);
    expect(shortlistedCount).toBe(1);

    expect(analytics.body.missingSkills[0]).toEqual({ skill: 'docker', count: 2 });
    expect(analytics.body.missingSkills.find((s) => s.skill === 'secret-skill')).toBeUndefined();
    expect(a1.status).toBe(201);
  });
});
