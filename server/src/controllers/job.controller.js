import { Application } from '../models/Application.js';
import { Job } from '../models/Job.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { escapeRegex } from '../utils/skills.js';

const SORT_MAP = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  exp_asc: { minYearsExperience: 1, createdAt: -1 },
  exp_desc: { minYearsExperience: -1, createdAt: -1 },
};

function buildSearchFilter(query) {
  const filter = {};

  if (query.q) {
    const regex = new RegExp(escapeRegex(query.q), 'i');
    filter.$or = [
      { title: regex },
      { company: regex },
      { location: regex },
      { description: regex },
      { requiredSkills: regex },
    ];
  }

  if (query.workMode) filter.workMode = query.workMode;
  if (query.employmentType) filter.employmentType = query.employmentType;
  if (query.skill) {
    filter.requiredSkills = new RegExp(escapeRegex(query.skill.toLowerCase()), 'i');
  }
  if (query.maxExp !== undefined) {
    filter.minYearsExperience = { $lte: query.maxExp };
  }

  return filter;
}

function buildPagination(page, limit, total) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    page,
    limit,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
}

function sanitizeSalary(salaryRange) {
  if (!salaryRange) return undefined;
  const hasMin = salaryRange.min !== undefined && salaryRange.min !== null;
  const hasMax = salaryRange.max !== undefined && salaryRange.max !== null;
  if (!hasMin && !hasMax) return undefined;
  return {
    ...(hasMin ? { min: salaryRange.min } : {}),
    ...(hasMax ? { max: salaryRange.max } : {}),
    currency: salaryRange.currency || 'INR',
  };
}

async function getOwnedJobOrThrow(jobId, userId) {
  const job = await Job.findById(jobId);
  if (!job) {
    throw new ApiError(404, 'Job not found');
  }
  if (job.recruiterId.toString() !== userId.toString()) {
    throw new ApiError(403, 'You can only manage jobs you created');
  }
  return job;
}

export const listJobs = asyncHandler(async (req, res) => {
  const { page, limit, sort } = req.query;
  const filter = {
    ...buildSearchFilter(req.query),
    status: 'open',
  };

  const sortOrder = SORT_MAP[sort] || SORT_MAP.newest;
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Job.find(filter).sort(sortOrder).skip(skip).limit(limit),
    Job.countDocuments(filter),
  ]);

  res.json({
    items: items.map((job) => job.toJSON()),
    pagination: buildPagination(page, limit, total),
  });
});

export const listMyJobs = asyncHandler(async (req, res) => {
  const { page, limit, sort, status } = req.query;
  const baseFilter = { recruiterId: req.user._id };
  const filter = {
    ...buildSearchFilter(req.query),
    ...baseFilter,
    ...(status ? { status } : {}),
  };

  const sortOrder = SORT_MAP[sort] || SORT_MAP.newest;
  const skip = (page - 1) * limit;

  const [items, total, groupedStats] = await Promise.all([
    Job.find(filter).sort(sortOrder).skip(skip).limit(limit),
    Job.countDocuments(filter),
    Job.aggregate([
      { $match: baseFilter },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  const stats = { total: 0, open: 0, closed: 0, draft: 0 };
  for (const row of groupedStats) {
    if (row._id in stats) stats[row._id] = row.count;
    stats.total += row.count;
  }

  res.json({
    items: items.map((job) => job.toJSON()),
    stats,
    pagination: buildPagination(page, limit, total),
  });
});

export const getJobById = asyncHandler(async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job) {
    throw new ApiError(404, 'Job not found');
  }

  const isOwner =
    req.user && req.user._id.toString() === job.recruiterId.toString();

  if (job.status !== 'open' && !isOwner) {
    throw new ApiError(404, 'Job not found');
  }

  let myApplication = null;
  if (req.user && req.user.role === 'candidate') {
    const appDoc = await Application.findOne({
      jobId: job._id,
      candidateId: req.user._id,
    });
    if (appDoc) myApplication = appDoc.toJSON();
  }

  res.json({ job: job.toJSON(), isOwner: Boolean(isOwner), myApplication });
});

export const createJob = asyncHandler(async (req, res) => {
  const salaryRange = sanitizeSalary(req.body.salaryRange);

  const job = await Job.create({
    ...req.body,
    salaryRange,
    recruiterId: req.user._id,
  });

  res.status(201).json({ job: job.toJSON() });
});

export const updateJob = asyncHandler(async (req, res) => {
  const job = await getOwnedJobOrThrow(req.params.id, req.user._id);

  const updates = { ...req.body };
  if ('salaryRange' in req.body) {
    updates.salaryRange = sanitizeSalary(req.body.salaryRange);
  }

  const embeddingChanged =
    'title' in updates || 'description' in updates || 'requiredSkills' in updates;
  if (embeddingChanged) {
    updates.embedding = [];
  }

  Object.assign(job, updates);
  await job.save();

  res.json({ job: job.toJSON() });
});

export const closeJob = asyncHandler(async (req, res) => {
  const job = await getOwnedJobOrThrow(req.params.id, req.user._id);
  job.status = 'closed';
  await job.save();

  res.json({ job: job.toJSON(), message: 'Job closed' });
});

export const reopenJob = asyncHandler(async (req, res) => {
  const job = await getOwnedJobOrThrow(req.params.id, req.user._id);
  job.status = 'open';
  await job.save();

  res.json({ job: job.toJSON(), message: 'Job reopened' });
});

export const deleteJob = asyncHandler(async (req, res) => {
  const job = await getOwnedJobOrThrow(req.params.id, req.user._id);
  await Application.deleteMany({ jobId: job._id });
  await job.deleteOne();

  res.json({ message: 'Job deleted successfully' });
});
