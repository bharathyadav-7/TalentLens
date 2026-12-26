import request from 'supertest';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('../src/services/ml.client.js', () => ({
  parseResumeWithML: vi.fn(),
}));

import { CandidateProfile } from '../src/models/CandidateProfile.js';
import { parseResumeWithML } from '../src/services/ml.client.js';
import { ApiError } from '../src/utils/ApiError.js';
import { MAX_RESUME_BYTES } from '../src/middleware/upload.middleware.js';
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

async function registerUser(email, role) {
  return createVerifiedUser({ email, role });
}

describe('Candidate Profile & Resume Upload API', () => {
  it('blocks unauthenticated and recruiter users from /api/profile/*', async () => {
    const recruiter = await registerUser('rec@example.com', 'recruiter');

    expect((await request(app).get('/api/profile/me')).status).toBe(401);
    expect(
      (
        await request(app)
          .get('/api/profile/me')
          .set('Authorization', `Bearer ${recruiter.token}`)
      ).status
    ).toBe(403);
    expect(
      (
        await request(app)
          .post('/api/profile/resume')
          .set('Authorization', `Bearer ${recruiter.token}`)
      ).status
    ).toBe(403);
  });

  it('rejects invalid file extensions, spoofed PDF signatures, empty and oversized files', async () => {
    const cand = await registerUser('cand@example.com', 'candidate');

    const txt = await request(app)
      .post('/api/profile/resume')
      .set('Authorization', `Bearer ${cand.token}`)
      .attach('resume', Buffer.from('plain text resume'), {
        filename: 'resume.txt',
        contentType: 'text/plain',
      });
    expect(txt.status).toBe(415);

    const spoof = await request(app)
      .post('/api/profile/resume')
      .set('Authorization', `Bearer ${cand.token}`)
      .attach('resume', Buffer.from('not a real pdf header'), {
        filename: 'fake.pdf',
        contentType: 'application/pdf',
      });
    expect(spoof.status).toBe(415);

    const empty = await request(app)
      .post('/api/profile/resume')
      .set('Authorization', `Bearer ${cand.token}`)
      .attach('resume', Buffer.alloc(0), {
        filename: 'empty.pdf',
        contentType: 'application/pdf',
      });
    expect(empty.status).toBe(400);

    const oversized = Buffer.concat([
      Buffer.from('%PDF-1.4\n'),
      Buffer.alloc(MAX_RESUME_BYTES + 100),
    ]);
    const big = await request(app)
      .post('/api/profile/resume')
      .set('Authorization', `Bearer ${cand.token}`)
      .attach('resume', oversized, {
        filename: 'big.pdf',
        contentType: 'application/pdf',
      });
    expect(big.status).toBe(413);
    expect(parseResumeWithML).not.toHaveBeenCalled();
  });

  it('parses valid PDF via ML client, stores extracted text (no raw file), and returns it to owning candidate', async () => {
    const cand = await registerUser('cand@example.com', 'candidate');
    const otherCand = await registerUser('other@example.com', 'candidate');

    parseResumeWithML.mockResolvedValueOnce({
      fileType: 'pdf',
      pageCount: 1,
      extractedText: 'Private extracted resume text for Aarav.',
      summary: 'CS undergrad focused on backend APIs.',
      skills: ['javascript', 'react', 'node.js'],
      yearsOfExperience: 1,
      education: [{ degree: 'B.Tech CS', institution: 'Example College', field: 'CS', year: '2026', details: '' }],
      experience: [{ title: 'Intern', company: 'Acme', duration: '2024 - 2025', durationMonths: 12, description: 'Built APIs' }],
      projects: [{ title: 'TalentLens', description: 'AI hiring', technologies: ['react', 'fastapi'] }],
      warnings: ['Please confirm your years of experience.'],
    });

    const uploadRes = await request(app)
      .post('/api/profile/resume')
      .set('Authorization', `Bearer ${cand.token}`)
      .attach('resume', Buffer.from('%PDF-1.4 valid stub content'), {
        filename: 'my-resume.pdf',
        contentType: 'application/pdf',
      });

    expect(uploadRes.status).toBe(200);
    expect(parseResumeWithML).toHaveBeenCalledTimes(1);
    expect(uploadRes.body.profile.resumeExtractedText).toBe(
      'Private extracted resume text for Aarav.'
    );
    expect(uploadRes.body.profile.reviewedAt).toBeNull();
    expect(uploadRes.body.profile.resumeMeta.originalFileName).toBe('my-resume.pdf');

    // Default Mongoose queries hide resumeExtractedText (prevent accidental recruiter leaks)
    const defaultQuery = await CandidateProfile.findOne({ userId: cand.user.id });
    expect(defaultQuery.resumeExtractedText).toBeUndefined();

    // Another candidate only sees their own (empty) profile
    const otherRes = await request(app)
      .get('/api/profile/me')
      .set('Authorization', `Bearer ${otherCand.token}`);
    expect(otherRes.status).toBe(200);
    expect(otherRes.body.profile).toBeNull();
  });

  it('allows candidate to review and correct parsed profile and marks reviewedAt', async () => {
    const cand = await registerUser('cand@example.com', 'candidate');

    const res = await request(app)
      .put('/api/profile/me')
      .set('Authorization', `Bearer ${cand.token}`)
      .send({
        headline: 'Full-Stack CS Undergrad',
        summary: 'Building transparent web systems.',
        skills: ['React', ' react ', 'Node.js', 'Docker'],
        yearsOfExperience: 1.5,
        education: [
          { degree: 'B.Tech', institution: 'ABC University', field: 'Computer Science', year: '2026' },
        ],
        experience: [
          { title: 'Backend Intern', company: 'Labs', duration: '6 months', durationMonths: 6, description: 'Built REST endpoints' },
        ],
        projects: [
          { title: 'TalentLens', description: 'Explainable matching', technologies: ['FastAPI', 'React'] },
        ],
      });

    expect(res.status).toBe(200);
    expect(res.body.profile.skills).toEqual(['react', 'node.js', 'docker']);
    expect(res.body.profile.projects[0].technologies).toEqual(['fastapi', 'react']);
    expect(res.body.profile.reviewedAt).toBeTruthy();
  });

  it('propagates clear 422 errors for unreadable scanned/encrypted resumes', async () => {
    const cand = await registerUser('cand@example.com', 'candidate');
    parseResumeWithML.mockRejectedValueOnce(
      new ApiError(
        422,
        'No readable text was found in this PDF. Scanned or image-only resumes cannot be parsed.',
        [{ field: 'code', message: 'NO_TEXT_FOUND' }]
      )
    );

    const res = await request(app)
      .post('/api/profile/resume')
      .set('Authorization', `Bearer ${cand.token}`)
      .attach('resume', Buffer.from('%PDF-1.4 image-only stub'), {
        filename: 'scanned.pdf',
        contentType: 'application/pdf',
      });

    expect(res.status).toBe(422);
    expect(res.body.error).toContain('Scanned or image-only');
  });

  it('lets candidate delete extracted resume text and metadata', async () => {
    const cand = await registerUser('cand@example.com', 'candidate');
    await CandidateProfile.create({
      userId: cand.user.id,
      skills: ['python'],
      resumeExtractedText: 'Secret text',
      resumeMeta: {
        originalFileName: 'r.pdf',
        fileType: 'pdf',
        fileSizeBytes: 1200,
        pageCount: 1,
        parsedAt: new Date(),
      },
    });

    const res = await request(app)
      .delete('/api/profile/resume')
      .set('Authorization', `Bearer ${cand.token}`);

    expect(res.status).toBe(200);
    expect(res.body.profile.resumeExtractedText).toBe('');
    expect(res.body.profile.resumeMeta).toBeUndefined();
    expect(res.body.profile.skills).toEqual(['python']);
  });
});
