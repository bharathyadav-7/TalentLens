import { Application } from '../models/Application.js';
import { CandidateProfile } from '../models/CandidateProfile.js';
import { Job } from '../models/Job.js';
import { scoreCandidateForJob } from '../services/matching.service.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  canTransitionStatus,
  getAllowedNextStages,
  getUndoTarget,
  isTerminalStage,
} from '../utils/statusTransitions.js';

function attachTransitionMeta(appJson) {
  const undoTarget = getUndoTarget(appJson.statusHistory);
  return {
    ...appJson,
    allowedNextStages: getAllowedNextStages(appJson.status),
    canUndo: Boolean(undoTarget),
    undoTarget,
  };
}

async function getOwnedApplicationOrThrow(applicationId, recruiterId, { selectNotes = false } = {}) {
  const query = Application.findById(applicationId);
  if (selectNotes) query.select('+recruiterNotes');
  const application = await query;

  if (!application) {
    throw new ApiError(404, 'Application not found');
  }

  const job = await Job.findById(application.jobId);
  if (!job) {
    throw new ApiError(404, 'Associated job not found');
  }

  if (job.recruiterId.toString() !== recruiterId.toString()) {
    throw new ApiError(403, 'You can only manage applicants for your own jobs');
  }

  return { application, job };
}

export const previewJobMatch = asyncHandler(async (req, res) => {
  const job = await Job.findOne({ _id: req.params.id, status: 'open' }).select(
    '+embedding'
  );
  if (!job) {
    throw new ApiError(404, 'Open job not found');
  }

  const profile = await CandidateProfile.findOne({
    userId: req.user._id,
  }).select('+embedding');

  if (!profile) {
    return res.json({
      hasProfile: false,
      match: null,
      message:
        'Upload a resume or save your profile skills to see your transparent match score.',
    });
  }

  const match = await scoreCandidateForJob(profile, job, {
    trigger: 'apply',
    persistEmbeddings: true,
  });

  res.json({
    hasProfile: true,
    match,
  });
});

export const applyToJob = asyncHandler(async (req, res) => {
  const job = await Job.findById(req.params.id).select('+embedding');
  if (!job || job.status !== 'open') {
    throw new ApiError(404, 'This job is not open for applications');
  }

  const existing = await Application.findOne({
    jobId: job._id,
    candidateId: req.user._id,
  });
  if (existing) {
    throw new ApiError(409, 'You have already applied to this job');
  }

  const profile = await CandidateProfile.findOne({
    userId: req.user._id,
  }).select('+embedding');

  if (!profile) {
    throw new ApiError(
      400,
      'Please complete your Profile & Resume before applying so we can compute your match breakdown.'
    );
  }

  // Always compute snapshot on apply; scores assist humans and never auto-reject.
  const matchSnapshot = await scoreCandidateForJob(profile, job, {
    trigger: 'apply',
    persistEmbeddings: true,
  });

  const application = await Application.create({
    jobId: job._id,
    candidateId: req.user._id,
    status: 'Applied',
    statusHistory: [
      {
        status: 'Applied',
        previousStatus: null,
        changedBy: req.user._id,
        changedAt: new Date(),
        isUndo: false,
        note: 'Application submitted',
      },
    ],
    coverNote: req.body?.coverNote || '',
    matchSnapshot,
  });

  res.status(201).json({
    application: application.toJSON(),
    message: 'Application submitted successfully.',
  });
});

export const getMyApplications = asyncHandler(async (req, res) => {
  const apps = await Application.find({ candidateId: req.user._id })
    .sort({ createdAt: -1 })
    .populate({
      path: 'jobId',
      select: 'title company location workMode employmentType status minYearsExperience',
    });

  const items = apps.map((doc) => {
    const json = doc.toJSON();
    const jobObj = doc.jobId;
    return {
      ...json,
      jobId: jobObj?._id ? jobObj._id.toString() : json.jobId,
      job: jobObj?._id
        ? {
            id: jobObj._id.toString(),
            title: jobObj.title,
            company: jobObj.company,
            location: jobObj.location,
            workMode: jobObj.workMode,
            employmentType: jobObj.employmentType,
            status: jobObj.status,
            minYearsExperience: jobObj.minYearsExperience,
          }
        : null,
    };
  });

  res.json({ items });
});

export const getRankedApplicants = asyncHandler(async (req, res) => {
  const job = await Job.findById(req.params.id);
  if (!job) {
    throw new ApiError(404, 'Job not found');
  }
  if (job.recruiterId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'You can only view applicants for your own jobs');
  }

  const apps = await Application.find({ jobId: job._id })
    .sort({ 'matchSnapshot.totalScore': -1, createdAt: 1 })
    .populate('candidateId', 'name email')
    .populate('statusHistory.changedBy', 'name role')
    .select('+recruiterNotes');

  const candidateIds = apps.map((a) => a.candidateId?._id).filter(Boolean);

  // Explicitly exclude resumeExtractedText and embedding (candidate-only privacy rule).
  const profiles = await CandidateProfile.find({
    userId: { $in: candidateIds },
  }).select(
    'userId headline summary skills yearsOfExperience experience projects education reviewedAt'
  );

  const profileMap = new Map(
    profiles.map((p) => [p.userId.toString(), p.toJSON()])
  );

  const items = apps.map((doc) => {
    const json = attachTransitionMeta(doc.toJSON());
    const cand = doc.candidateId;
    const candId = cand?._id ? cand._id.toString() : json.candidateId;

    return {
      ...json,
      candidateId: candId,
      candidate: cand?._id
        ? {
            id: candId,
            name: cand.name,
            email: cand.email,
          }
        : null,
      profile: profileMap.get(candId) || null,
    };
  });

  res.json({
    job: job.toJSON(),
    items,
  });
});

export const updateApplicationStatus = asyncHandler(async (req, res) => {
  const { status: nextStatus, note = '' } = req.body;
  const { application } = await getOwnedApplicationOrThrow(
    req.params.id,
    req.user._id,
    { selectNotes: true }
  );

  const currentStatus = application.status;

  if (currentStatus === nextStatus) {
    throw new ApiError(400, `Application is already in ${currentStatus} stage`);
  }

  if (isTerminalStage(currentStatus)) {
    throw new ApiError(
      400,
      `${currentStatus} is a final stage. Use Undo Last Move if you need to revert it.`
    );
  }

  if (!canTransitionStatus(currentStatus, nextStatus)) {
    const allowed = getAllowedNextStages(currentStatus);
    throw new ApiError(
      400,
      `Cannot move from ${currentStatus} to ${nextStatus}. Allowed next stages: ${allowed.join(', ')}.`
    );
  }

  application.status = nextStatus;
  application.statusHistory.push({
    status: nextStatus,
    previousStatus: currentStatus,
    changedBy: req.user._id,
    changedAt: new Date(),
    isUndo: false,
    note,
  });

  await application.save();
  await application.populate('statusHistory.changedBy', 'name role');

  res.json({
    application: attachTransitionMeta(application.toJSON()),
    message: `Moved applicant from ${currentStatus} to ${nextStatus}.`,
  });
});

export const undoApplicationStatus = asyncHandler(async (req, res) => {
  const { note = '' } = req.body || {};
  const { application } = await getOwnedApplicationOrThrow(
    req.params.id,
    req.user._id,
    { selectNotes: true }
  );

  const undoTarget = getUndoTarget(application.statusHistory);
  if (!undoTarget) {
    throw new ApiError(400, 'There is no previous status move available to undo.');
  }

  const currentStatus = application.status;
  application.status = undoTarget;
  application.statusHistory.push({
    status: undoTarget,
    previousStatus: currentStatus,
    changedBy: req.user._id,
    changedAt: new Date(),
    isUndo: true,
    note: note || `Undid move from ${undoTarget} to ${currentStatus}`,
  });

  await application.save();
  await application.populate('statusHistory.changedBy', 'name role');

  res.json({
    application: attachTransitionMeta(application.toJSON()),
    message: `Reverted status from ${currentStatus} back to ${undoTarget}.`,
  });
});

export const updateRecruiterNotes = asyncHandler(async (req, res) => {
  const { application } = await getOwnedApplicationOrThrow(
    req.params.id,
    req.user._id,
    { selectNotes: true }
  );

  application.recruiterNotes = req.body.recruiterNotes;
  await application.save();

  res.json({
    recruiterNotes: application.recruiterNotes,
    message: 'Private note saved.',
  });
});

export const rescoreApplication = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id).select('+recruiterNotes');
  if (!application) {
    throw new ApiError(404, 'Application not found');
  }

  const job = await Job.findById(application.jobId).select('+embedding');
  if (!job) {
    throw new ApiError(404, 'Associated job not found');
  }
  if (job.recruiterId.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'You can only re-score applicants for your own jobs');
  }

  const profile = await CandidateProfile.findOne({
    userId: application.candidateId,
  }).select('+embedding');

  if (!profile) {
    throw new ApiError(404, 'Candidate profile not found');
  }

  const refreshedSnapshot = await scoreCandidateForJob(profile, job, {
    trigger: 'rescore',
    persistEmbeddings: true,
  });

  application.matchSnapshot = refreshedSnapshot;
  await application.save();
  await application.populate('statusHistory.changedBy', 'name role');

  res.json({
    application: attachTransitionMeta(application.toJSON()),
    message: 'Applicant match score refreshed.',
  });
});
