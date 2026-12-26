/**
 * Idempotent Phase 9 demo seed script.
 *
 * Seeds 4 pre-verified recruiters from fictional companies and 3 open
 * internship/fresher demo jobs each (12 jobs total) covering frontend,
 * backend, full-stack, ML, data, QA, and DevOps roles.
 *
 * Reads DEMO_PASSWORD from server/.env.
 * Safe to run repeatedly — uses upsert keys so no duplicates are created.
 *
 * Usage (from server/):
 *   npm run seed:demo
 */
import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import bcrypt from 'bcryptjs';
import { connectDB, disconnectDB } from '../config/db.js';
import { Job } from '../models/Job.js';
import { User } from '../models/User.js';

export const DEMO_RECRUITERS = [
  {
    name: 'Priya Nair',
    email: 'demo.northstar@gmail.com',
    company: 'Northstar WebWorks (Demo)',
    jobs: [
      {
        title: '[DEMO] Frontend Engineering Intern',
        location: 'Remote (India)',
        workMode: 'remote',
        employmentType: 'internship',
        salaryRange: { min: 20000, max: 35000, currency: 'INR' },
        minYearsExperience: 0,
        requiredSkills: ['html', 'css', 'javascript', 'react', 'tailwind css'],
        niceToHaveSkills: ['typescript', 'vite', 'git'],
        description:
          'Demo job posting for TalentLens testing.\n\nJoin the Northstar WebWorks UI team to build responsive, accessible React interfaces with Tailwind CSS. You will convert design specs into reusable components, handle loading/error states, and pair with mentors on code reviews.',
      },
      {
        title: '[DEMO] Full-Stack Developer (Fresher)',
        location: 'Bengaluru, India',
        workMode: 'hybrid',
        employmentType: 'full-time',
        salaryRange: { min: 650000, max: 1000000, currency: 'INR' },
        minYearsExperience: 0,
        requiredSkills: ['javascript', 'react', 'node.js', 'express', 'mongodb'],
        niceToHaveSkills: ['typescript', 'docker', 'rest api'],
        description:
          'Demo job posting for TalentLens testing.\n\nBuild end-to-end features across our React frontend and Express/MongoDB REST APIs. Ideal for CS graduates who have built academic or personal full-stack projects and care about clean input validation and authentication.',
      },
      {
        title: '[DEMO] QA Automation Intern',
        location: 'Chennai, India',
        workMode: 'hybrid',
        employmentType: 'internship',
        salaryRange: { min: 18000, max: 28000, currency: 'INR' },
        minYearsExperience: 0,
        requiredSkills: ['javascript', 'git', 'rest api', 'cypress', 'html'],
        niceToHaveSkills: ['playwright', 'jest', 'cicd'],
        description:
          'Demo job posting for TalentLens testing.\n\nWrite automated end-to-end UI and API regression checks for our customer web portal. Learn how to turn bug reports into reliable automated test suites that run on every pull request.',
      },
    ],
  },
  {
    name: 'Vikram Menon',
    email: 'demo.helios@gmail.com',
    company: 'Helios Cloud Systems (Demo)',
    jobs: [
      {
        title: '[DEMO] Backend Node.js Developer (Fresher)',
        location: 'Remote (India)',
        workMode: 'remote',
        employmentType: 'full-time',
        salaryRange: { min: 700000, max: 1100000, currency: 'INR' },
        minYearsExperience: 0,
        requiredSkills: ['node.js', 'express', 'javascript', 'mongodb', 'rest api'],
        niceToHaveSkills: ['redis', 'postgresql', 'docker'],
        description:
          'Demo job posting for TalentLens testing.\n\nDesign and maintain REST APIs powering billing and notification workflows at Helios Cloud Systems. Work on schema validation, rate limiting, logging, and automated integration tests.',
      },
      {
        title: '[DEMO] DevOps & Cloud Intern',
        location: 'Hyderabad, India',
        workMode: 'hybrid',
        employmentType: 'internship',
        salaryRange: { min: 22000, max: 35000, currency: 'INR' },
        minYearsExperience: 0,
        requiredSkills: ['linux', 'docker', 'git', 'cicd', 'aws'],
        niceToHaveSkills: ['kubernetes', 'nginx', 'python'],
        description:
          'Demo job posting for TalentLens testing.\n\nAssist platform engineers with containerizing microservices, improving CI/CD pipelines, monitoring health checks, and automating staging deployments on cloud infrastructure.',
      },
      {
        title: '[DEMO] Full-Stack Platform Intern',
        location: 'Remote (India)',
        workMode: 'remote',
        employmentType: 'internship',
        salaryRange: { min: 25000, max: 40000, currency: 'INR' },
        minYearsExperience: 0,
        requiredSkills: ['typescript', 'react', 'node.js', 'postgresql', 'docker'],
        niceToHaveSkills: ['next.js', 'redis', 'vitest'],
        description:
          'Demo job posting for TalentLens testing.\n\nHelp build internal developer dashboards combining TypeScript React views with Node.js/PostgreSQL APIs. Great fit for interns excited about developer tooling and cloud observability.',
      },
    ],
  },
  {
    name: 'Meera Kulkarni',
    email: 'demo.kestrel@gmail.com',
    company: 'Kestrel AI Labs (Demo)',
    jobs: [
      {
        title: '[DEMO] Machine Learning Intern',
        location: 'Bengaluru, India',
        workMode: 'hybrid',
        employmentType: 'internship',
        salaryRange: { min: 28000, max: 45000, currency: 'INR' },
        minYearsExperience: 0,
        requiredSkills: ['python', 'machine learning', 'numpy', 'pandas', 'scikit-learn'],
        niceToHaveSkills: ['pytorch', 'natural language processing', 'fastapi'],
        description:
          'Demo job posting for TalentLens testing.\n\nPrototype and evaluate text classification and embedding retrieval models with clear offline metrics. Collaborate with backend engineers to wrap reproducible experiments inside FastAPI services.',
      },
      {
        title: '[DEMO] Data Analyst (Fresher)',
        location: 'Remote (India)',
        workMode: 'remote',
        employmentType: 'full-time',
        salaryRange: { min: 600000, max: 950000, currency: 'INR' },
        minYearsExperience: 0,
        requiredSkills: ['sql', 'python', 'pandas', 'numpy', 'matplotlib'],
        niceToHaveSkills: ['postgresql', 'git', 'machine learning'],
        description:
          'Demo job posting for TalentLens testing.\n\nAnalyze product funnel trends, clean messy datasets, and communicate actionable insights through clear charts and SQL queries for engineering and product stakeholders.',
      },
      {
        title: '[DEMO] Python Backend Intern',
        location: 'Pune, India',
        workMode: 'onsite',
        employmentType: 'internship',
        salaryRange: { min: 20000, max: 32000, currency: 'INR' },
        minYearsExperience: 0,
        requiredSkills: ['python', 'fastapi', 'rest api', 'postgresql', 'pytest'],
        niceToHaveSkills: ['docker', 'redis', 'git'],
        description:
          'Demo job posting for TalentLens testing.\n\nBuild typed FastAPI endpoints that serve ML predictions, validate uploads in memory, and stay fast under load. Write thorough Pytest coverage for edge cases.',
      },
    ],
  },
  {
    name: 'Arjun Deshmukh',
    email: 'demo.fjord@gmail.com',
    company: 'Fjord Quality Tech (Demo)',
    jobs: [
      {
        title: '[DEMO] QA & Testing Engineer (Fresher)',
        location: 'Remote (India)',
        workMode: 'remote',
        employmentType: 'full-time',
        salaryRange: { min: 500000, max: 800000, currency: 'INR' },
        minYearsExperience: 0,
        requiredSkills: ['python', 'pytest', 'sql', 'rest api', 'git'],
        niceToHaveSkills: ['playwright', 'docker', 'linux'],
        description:
          'Demo job posting for TalentLens testing.\n\nOwn test plans, exploratory testing, and automated API checks across our core release cycle. Work closely with developers to catch regressions and security flaws before launch.',
      },
      {
        title: '[DEMO] Data Engineering Intern',
        location: 'Mumbai, India',
        workMode: 'hybrid',
        employmentType: 'internship',
        salaryRange: { min: 22000, max: 35000, currency: 'INR' },
        minYearsExperience: 0,
        requiredSkills: ['python', 'sql', 'postgresql', 'pandas', 'linux'],
        niceToHaveSkills: ['docker', 'aws', 'mongodb'],
        description:
          'Demo job posting for TalentLens testing.\n\nBuild clean ETL pipelines, validate schema migrations, and monitor data quality checks powering analytics dashboards and ML training sets.',
      },
      {
        title: '[DEMO] DevOps Junior Engineer (Fresher)',
        location: 'Noida, India',
        workMode: 'onsite',
        employmentType: 'full-time',
        salaryRange: { min: 650000, max: 1050000, currency: 'INR' },
        minYearsExperience: 0.5,
        requiredSkills: ['docker', 'linux', 'cicd', 'git', 'nginx'],
        niceToHaveSkills: ['kubernetes', 'aws', 'google cloud'],
        description:
          'Demo job posting for TalentLens testing.\n\nMaintain containerized staging/production environments, configure reverse proxies, improve automated build checks, and document reliable incident runbooks.',
      },
    ],
  },
];

export async function seedDemoData({ password = process.env.DEMO_PASSWORD } = {}) {
  if (!password || password.length < 8) {
    throw new Error(
      'DEMO_PASSWORD must be set in server/.env (at least 8 characters, e.g. DemoLens123!).'
    );
  }

  const bcryptRounds = process.env.NODE_ENV === 'test' ? 4 : 12;
  const passwordHash = await bcrypt.hash(password, bcryptRounds);

  let recruitersCreated = 0;
  let recruitersUpdated = 0;
  let jobsCreated = 0;
  let jobsUpdated = 0;

  for (const recDef of DEMO_RECRUITERS) {
    const existingUser = await User.findOne({ email: recDef.email });
    const recruiter = await User.findOneAndUpdate(
      { email: recDef.email },
      {
        $set: {
          name: recDef.name,
          role: 'recruiter',
          passwordHash,
          isVerified: true,
        },
        $setOnInsert: {
          email: recDef.email,
          verifiedAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );

    if (existingUser) recruitersUpdated += 1;
    else recruitersCreated += 1;

    for (const jobDef of recDef.jobs) {
      const filter = { recruiterId: recruiter._id, title: jobDef.title };
      const existingJob = await Job.findOne(filter).select('_id');

      await Job.findOneAndUpdate(
        filter,
        {
          $set: {
            ...jobDef,
            company: recDef.company,
            recruiterId: recruiter._id,
            status: 'open',
          },
          $setOnInsert: {
            embedding: [],
            embeddingModel: 'BAAI/bge-small-en-v1.5',
          },
        },
        { upsert: true, new: true, runValidators: true }
      );

      if (existingJob) jobsUpdated += 1;
      else jobsCreated += 1;
    }
  }

  return {
    recruiters: { total: DEMO_RECRUITERS.length, created: recruitersCreated, updated: recruitersUpdated },
    jobs: { total: DEMO_RECRUITERS.length * 3, created: jobsCreated, updated: jobsUpdated },
  };
}

async function runCli() {
  await connectDB();
  try {
    console.log('Connected to MongoDB. Seeding demo recruiters & open jobs...');
    const summary = await seedDemoData();
    console.log(
      `\nDone! Recruiters: ${summary.recruiters.created} created, ${summary.recruiters.updated} updated.`
    );
    console.log(
      `Demo jobs: ${summary.jobs.created} created, ${summary.jobs.updated} updated.`
    );
    console.log('\nPre-verified demo recruiter accounts (password from DEMO_PASSWORD in server/.env):');
    for (const r of DEMO_RECRUITERS) {
      console.log(`  - ${r.email}  (${r.company})`);
    }
  } finally {
    await disconnectDB();
  }
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  runCli().catch((err) => {
    console.error('Demo seed failed:', err.message || err);
    process.exit(1);
  });
}
