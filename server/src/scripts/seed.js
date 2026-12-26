/**
 * Idempotent demo seed script for TalentLens.
 *
 * Creates pre-verified FAKE demo accounts, jobs, structured candidate profiles,
 * and applications across pipeline stages so reviewers can explore the app immediately.
 *
 * Usage (from server/):
 *   npm run seed
 *
 * Optional env var:
 *   DEMO_PASSWORD (defaults to "DemoLens123!")
 */
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db.js';
import { Application } from '../models/Application.js';
import { CandidateProfile } from '../models/CandidateProfile.js';
import { Job } from '../models/Job.js';
import { User } from '../models/User.js';

const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'DemoLens123!';

function buildDemoSnapshot({
  matchedSkills,
  missingSkills,
  rawCosine,
  candidateYears,
  minRequiredYears,
}) {
  const reqCount = matchedSkills.length + missingSkills.length;
  const skillScore = reqCount === 0 ? 100 : (matchedSkills.length / reqCount) * 100;
  const semScore = Math.max(0, Math.min(1, rawCosine)) * 100;
  const expScore =
    minRequiredYears === 0 ? 100 : Math.min(100, (candidateYears / minRequiredYears) * 100);

  const skillWeighted = skillScore * 0.5;
  const semWeighted = semScore * 0.35;
  const expWeighted = expScore * 0.15;
  const totalScore = Math.round((skillWeighted + semWeighted + expWeighted) * 10) / 10;

  return {
    totalScore,
    components: {
      skillOverlap: {
        score: Math.round(skillScore * 10) / 10,
        weight: 0.5,
        weighted: Math.round(skillWeighted * 10) / 10,
        matchedCount: matchedSkills.length,
        requiredCount: reqCount,
      },
      semanticSimilarity: {
        score: Math.round(semScore * 10) / 10,
        weight: 0.35,
        weighted: Math.round(semWeighted * 10) / 10,
        rawCosine,
      },
      experienceFit: {
        score: Math.round(expScore * 10) / 10,
        weight: 0.15,
        weighted: Math.round(expWeighted * 10) / 10,
        candidateYears,
        minRequiredYears,
      },
    },
    matchedSkills,
    missingSkills,
    reasons: [
      `Matched ${matchedSkills.length} of ${reqCount} required skills (${Math.round(skillScore)}%)`,
      missingSkills.length > 0
        ? `Missing required skills: ${missingSkills.join(', ')}`
        : 'All required skills matched',
      `Seeded demo semantic alignment (cosine ${rawCosine.toFixed(2)}) — click Re-score for live embeddings`,
      minRequiredYears === 0
        ? 'No minimum experience required (100% experience fit)'
        : `${candidateYears} yrs experience vs ${minRequiredYears} yrs required (${Math.round(expScore)}% fit)`,
    ],
    modelName: 'BAAI/bge-small-en-v1.5',
    weightsVersion: '1.0.0',
    trigger: 'apply',
    computedAt: new Date(),
  };
}

async function upsertVerifiedUser({ name, email, role, passwordHash }) {
  const existing = await User.findOne({ email });
  if (existing) {
    existing.name = name;
    existing.role = role;
    existing.isVerified = true;
    existing.verifiedAt = existing.verifiedAt || new Date();
    await existing.save();
    return existing;
  }
  return User.create({
    name,
    email,
    passwordHash,
    role,
    isVerified: true,
    verifiedAt: new Date(),
  });
}

async function seed() {
  await connectDB();
  console.log('Connected to MongoDB for demo seed...');

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

  const recruiter = await upsertVerifiedUser({
    name: 'Demo Recruiter',
    email: 'demo.recruiter@gmail.com',
    role: 'recruiter',
    passwordHash,
  });

  const cand1 = await upsertVerifiedUser({
    name: 'Maya Patel (Demo)',
    email: 'demo.candidate1@gmail.com',
    role: 'candidate',
    passwordHash,
  });

  const cand2 = await upsertVerifiedUser({
    name: 'Rohan Verma (Demo)',
    email: 'demo.candidate2@gmail.com',
    role: 'candidate',
    passwordHash,
  });

  const cand3 = await upsertVerifiedUser({
    name: 'Ananya Rao (Demo)',
    email: 'demo.candidate3@gmail.com',
    role: 'candidate',
    passwordHash,
  });

  // Candidate profiles (FAKE demo data; no raw files or personal contact details)
  await CandidateProfile.findOneAndUpdate(
    { userId: cand1._id },
    {
      $set: {
        headline: 'Full-Stack Developer · React & Node.js',
        summary: 'Demo profile focused on building accessible web apps and REST APIs.',
        skills: ['javascript', 'typescript', 'react', 'node.js', 'mongodb', 'tailwind css'],
        yearsOfExperience: 2,
        experience: [
          {
            title: 'Software Engineer Intern',
            company: 'Acme Web Labs (Demo)',
            duration: 'Jan 2024 - Dec 2025',
            durationMonths: 24,
            description: 'Built React dashboards, Express REST APIs, and MongoDB aggregations.',
          },
        ],
        projects: [
          {
            title: 'TaskFlow Board',
            description: 'Kanban collaboration app with optimistic updates and JWT auth.',
            technologies: ['react', 'node.js', 'mongodb'],
          },
        ],
        education: [
          { degree: 'B.Tech', institution: 'Demo Institute of Technology', field: 'Computer Science', year: '2025' },
        ],
        reviewedAt: new Date(),
        embedding: [],
      },
    },
    { upsert: true }
  );

  await CandidateProfile.findOneAndUpdate(
    { userId: cand2._id },
    {
      $set: {
        headline: 'Backend & API Engineer · Python / FastAPI',
        summary: 'Demo profile focused on scalable APIs, databases, and containerization.',
        skills: ['python', 'fastapi', 'postgresql', 'docker', 'node.js', 'redis'],
        yearsOfExperience: 1.5,
        experience: [
          {
            title: 'Backend Developer Intern',
            company: 'CloudStack Demo Corp',
            duration: 'Jun 2024 - Dec 2025',
            durationMonths: 18,
            description: 'Designed FastAPI microservices with Docker and PostgreSQL indexing.',
          },
        ],
        projects: [
          {
            title: 'DocuSearch API',
            description: 'Fast semantic search service built with FastAPI and vector similarity.',
            technologies: ['python', 'fastapi', 'docker'],
          },
        ],
        education: [
          { degree: 'B.E.', institution: 'Sample Engineering College', field: 'Information Science', year: '2025' },
        ],
        reviewedAt: new Date(),
        embedding: [],
      },
    },
    { upsert: true }
  );

  await CandidateProfile.findOneAndUpdate(
    { userId: cand3._id },
    {
      $set: {
        headline: 'Junior Frontend & UI Enthusiast',
        summary: 'Demo profile passionate about clean UI design and responsive layouts.',
        skills: ['html', 'css', 'javascript', 'react', 'tailwind css'],
        yearsOfExperience: 0.5,
        experience: [],
        projects: [
          {
            title: 'WeatherGlass',
            description: 'Glassmorphism weather dashboard with responsive mobile layout.',
            technologies: ['react', 'tailwind css', 'javascript'],
          },
        ],
        education: [
          { degree: 'B.Sc.', institution: 'Example University', field: 'Computer Science', year: '2026' },
        ],
        reviewedAt: new Date(),
        embedding: [],
      },
    },
    { upsert: true }
  );

  const jobDefs = [
    {
      title: 'Full-Stack Developer',
      company: 'TalentLens Demo Co.',
      location: 'Bengaluru / Remote',
      workMode: 'hybrid',
      employmentType: 'full-time',
      salaryRange: { min: 900000, max: 1500000, currency: 'INR' },
      description:
        'Build modern React + Tailwind interfaces and Express/MongoDB REST APIs with automated tests and strong authentication practices.',
      requiredSkills: ['javascript', 'react', 'node.js', 'mongodb', 'docker'],
      niceToHaveSkills: ['typescript', 'tailwind css'],
      minYearsExperience: 1,
      status: 'open',
    },
    {
      title: 'Backend API Engineer',
      company: 'TalentLens Demo Co.',
      location: 'Remote',
      workMode: 'remote',
      employmentType: 'full-time',
      salaryRange: { min: 1000000, max: 1600000, currency: 'INR' },
      description:
        'Design high-reliability FastAPI and Node.js backend services with PostgreSQL, Redis caching, and containerized deployments.',
      requiredSkills: ['python', 'fastapi', 'postgresql', 'docker', 'redis'],
      niceToHaveSkills: ['kubernetes', 'aws'],
      minYearsExperience: 1,
      status: 'open',
    },
    {
      title: 'Frontend Engineering Intern',
      company: 'TalentLens Demo Co.',
      location: 'Hyderabad / Hybrid',
      workMode: 'hybrid',
      employmentType: 'internship',
      salaryRange: { min: 25000, max: 40000, currency: 'INR' },
      description:
        'Work with designers and engineers to build accessible, responsive React components and smooth UI transitions.',
      requiredSkills: ['html', 'css', 'javascript', 'react', 'tailwind css'],
      niceToHaveSkills: ['typescript'],
      minYearsExperience: 0,
      status: 'open',
    },
  ];

  const jobs = [];
  for (const def of jobDefs) {
    let job = await Job.findOne({ recruiterId: recruiter._id, title: def.title });
    if (!job) {
      job = await Job.create({ ...def, recruiterId: recruiter._id });
    }
    jobs.push(job);
  }

  const [fullStackJob, backendJob, internJob] = jobs;

  const appSpecs = [
    {
      job: fullStackJob,
      candidate: cand1,
      status: 'Shortlisted',
      coverNote: 'Demo cover note: Excited to build transparent hiring workflows.',
      snapshot: buildDemoSnapshot({
        matchedSkills: ['javascript', 'react', 'node.js', 'mongodb'],
        missingSkills: ['docker'],
        rawCosine: 0.78,
        candidateYears: 2,
        minRequiredYears: 1,
      }),
      history: [
        { status: 'Applied', previousStatus: null, changedBy: cand1._id, isUndo: false, note: 'Application submitted' },
        { status: 'Shortlisted', previousStatus: 'Applied', changedBy: recruiter._id, isUndo: false, note: 'Strong full-stack match' },
      ],
    },
    {
      job: fullStackJob,
      candidate: cand2,
      status: 'Applied',
      coverNote: 'Demo cover note: Strong backend background, eager to grow on frontend.',
      snapshot: buildDemoSnapshot({
        matchedSkills: ['node.js', 'docker'],
        missingSkills: ['javascript', 'react', 'mongodb'],
        rawCosine: 0.64,
        candidateYears: 1.5,
        minRequiredYears: 1,
      }),
      history: [
        { status: 'Applied', previousStatus: null, changedBy: cand2._id, isUndo: false, note: 'Application submitted' },
      ],
    },
    {
      job: backendJob,
      candidate: cand2,
      status: 'Interview',
      coverNote: 'Demo cover note: Experienced with FastAPI, PostgreSQL, and Docker.',
      snapshot: buildDemoSnapshot({
        matchedSkills: ['python', 'fastapi', 'postgresql', 'docker', 'redis'],
        missingSkills: [],
        rawCosine: 0.86,
        candidateYears: 1.5,
        minRequiredYears: 1,
      }),
      history: [
        { status: 'Applied', previousStatus: null, changedBy: cand2._id, isUndo: false, note: 'Application submitted' },
        { status: 'Interview', previousStatus: 'Applied', changedBy: recruiter._id, isUndo: false, note: 'Fast-tracked to technical interview' },
      ],
    },
    {
      job: internJob,
      candidate: cand3,
      status: 'Offered',
      coverNote: 'Demo cover note: Love building accessible dark-mode UIs.',
      snapshot: buildDemoSnapshot({
        matchedSkills: ['html', 'css', 'javascript', 'react', 'tailwind css'],
        missingSkills: [],
        rawCosine: 0.82,
        candidateYears: 0.5,
        minRequiredYears: 0,
      }),
      history: [
        { status: 'Applied', previousStatus: null, changedBy: cand3._id, isUndo: false, note: 'Application submitted' },
        { status: 'Shortlisted', previousStatus: 'Applied', changedBy: recruiter._id, isUndo: false, note: 'Great UI project' },
        { status: 'Interview', previousStatus: 'Shortlisted', changedBy: recruiter._id, isUndo: false, note: 'Solid frontend interview' },
        { status: 'Offered', previousStatus: 'Interview', changedBy: recruiter._id, isUndo: false, note: 'Offer extended' },
      ],
    },
  ];

  for (const spec of appSpecs) {
    const existing = await Application.findOne({
      jobId: spec.job._id,
      candidateId: spec.candidate._id,
    });
    if (!existing) {
      await Application.create({
        jobId: spec.job._id,
        candidateId: spec.candidate._id,
        status: spec.status,
        coverNote: spec.coverNote,
        matchSnapshot: spec.snapshot,
        statusHistory: spec.history.map((h, i) => ({
          ...h,
          changedAt: new Date(Date.now() - (spec.history.length - i) * 3600 * 1000),
        })),
      });
    }
  }

  console.log('\nDemo seed complete! Pre-verified accounts:');
  console.log(`  Recruiter : demo.recruiter@gmail.com  (password: ${DEMO_PASSWORD})`);
  console.log(`  Candidate : demo.candidate1@gmail.com (password: ${DEMO_PASSWORD})`);
  console.log(`  Candidate : demo.candidate2@gmail.com (password: ${DEMO_PASSWORD})`);
  console.log(`  Candidate : demo.candidate3@gmail.com (password: ${DEMO_PASSWORD})`);
  console.log('\nCreated/verified 3 open jobs and 4 sample applications across stages.');

  await disconnectDB();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
