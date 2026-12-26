import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const REQUEST_TIMEOUT_MS = 45000;

async function callML(path, options = {}, timeoutMs = REQUEST_TIMEOUT_MS) {
  let response;
  try {
    response = await fetch(`${env.ML_SERVICE_URL}${path}`, {
      ...options,
      headers: {
        'X-Internal-Secret': env.ML_SERVICE_SECRET,
        ...(options.headers || {}),
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw new ApiError(
      503,
      'ML matching service is temporarily unavailable. Please ensure the ML service is running and try again.',
      err?.name === 'TimeoutError'
        ? [{ field: 'timeout', message: 'ML service timed out' }]
        : null
    );
  }

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      data?.error || data?.detail || 'ML service request failed.';
    const details = data?.code ? [{ field: 'code', message: data.code }] : null;
    throw new ApiError(response.status, message, details);
  }

  return data;
}

export async function parseResumeWithML({ buffer, originalname, mimetype }) {
  const form = new FormData();
  const blob = new Blob([buffer], {
    type: mimetype || 'application/octet-stream',
  });
  form.append('file', blob, originalname || 'resume.pdf');

  return callML('/parse-resume', { method: 'POST', body: form }, 30000);
}

export async function computeMatchWithML({
  candidate,
  job,
  returnEmbeddings = false,
}) {
  // Strictly construct bias-free payload — NEVER include name, email,
  // education/college, headline, summary, company, or contact details.
  const sanitizedCandidate = {
    skills: candidate.skills || [],
    yearsOfExperience: candidate.yearsOfExperience ?? 0,
    experience: (candidate.experience || []).map((exp) => ({
      description: exp.description || '',
    })),
    projects: (candidate.projects || []).map((proj) => ({
      title: proj.title || '',
      description: proj.description || '',
      technologies: proj.technologies || [],
    })),
    ...(Array.isArray(candidate.embedding) && candidate.embedding.length > 0
      ? { embedding: candidate.embedding }
      : {}),
  };

  const sanitizedJob = {
    title: job.title || '',
    description: job.description || '',
    requiredSkills: job.requiredSkills || [],
    minYearsExperience: job.minYearsExperience ?? 0,
    ...(Array.isArray(job.embedding) && job.embedding.length > 0
      ? { embedding: job.embedding }
      : {}),
  };

  return callML('/match', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      candidate: sanitizedCandidate,
      job: sanitizedJob,
      returnEmbeddings,
    }),
  });
}
