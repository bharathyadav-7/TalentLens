import { Application } from '../models/Application.js';
import { Job } from '../models/Job.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ALL_STAGES } from '../utils/statusTransitions.js';

export const getRecruiterAnalyticsOverview = asyncHandler(async (req, res) => {
  const jobs = await Job.find({ recruiterId: req.user._id })
    .select('_id title company status createdAt')
    .sort({ createdAt: -1 })
    .lean();

  const jobIds = jobs.map((j) => j._id);

  if (jobIds.length === 0) {
    return res.json({
      summary: {
        totalJobs: 0,
        openJobs: 0,
        totalApplications: 0,
        avgMatchScore: 0,
        offeredCount: 0,
      },
      applicationsPerJob: [],
      stageFunnel: ALL_STAGES.map((stage) => ({ stage, count: 0 })),
      missingSkills: [],
    });
  }

  const [perJobAgg, stageAgg, missingSkillsAgg, overallAgg] = await Promise.all([
    Application.aggregate([
      { $match: { jobId: { $in: jobIds } } },
      {
        $group: {
          _id: '$jobId',
          applications: { $sum: 1 },
          avgScore: { $avg: '$matchSnapshot.totalScore' },
        },
      },
    ]),
    Application.aggregate([
      { $match: { jobId: { $in: jobIds } } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
    ]),
    Application.aggregate([
      { $match: { jobId: { $in: jobIds } } },
      { $unwind: '$matchSnapshot.missingSkills' },
      {
        $group: {
          _id: '$matchSnapshot.missingSkills',
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 10 },
    ]),
    Application.aggregate([
      { $match: { jobId: { $in: jobIds } } },
      {
        $group: {
          _id: null,
          totalApplications: { $sum: 1 },
          avgScore: { $avg: '$matchSnapshot.totalScore' },
        },
      },
    ]),
  ]);

  const perJobMap = new Map(
    perJobAgg.map((row) => [
      row._id.toString(),
      {
        applications: row.applications,
        avgScore: Math.round((row.avgScore || 0) * 10) / 10,
      },
    ])
  );

  const stageMap = new Map(stageAgg.map((row) => [row._id, row.count]));

  const applicationsPerJob = jobs.map((job) => {
    const metrics = perJobMap.get(job._id.toString()) || {
      applications: 0,
      avgScore: 0,
    };
    return {
      jobId: job._id.toString(),
      title: job.title,
      shortTitle:
        job.title.length > 22 ? `${job.title.slice(0, 20)}…` : job.title,
      status: job.status,
      applications: metrics.applications,
      avgScore: metrics.avgScore,
    };
  });

  const stageFunnel = ALL_STAGES.map((stage) => ({
    stage,
    count: stageMap.get(stage) || 0,
  }));

  const missingSkills = missingSkillsAgg.map((row) => ({
    skill: row._id,
    count: row.count,
  }));

  const overall = overallAgg[0] || { totalApplications: 0, avgScore: 0 };

  res.json({
    summary: {
      totalJobs: jobs.length,
      openJobs: jobs.filter((j) => j.status === 'open').length,
      totalApplications: overall.totalApplications,
      avgMatchScore: Math.round((overall.avgScore || 0) * 10) / 10,
      offeredCount: stageMap.get('Offered') || 0,
    },
    applicationsPerJob,
    stageFunnel,
    missingSkills,
  });
});
