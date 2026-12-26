import { CandidateProfile } from '../models/CandidateProfile.js';
import { parseResumeWithML } from '../services/ml.client.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const getMyProfile = asyncHandler(async (req, res) => {
  // Explicitly include resumeExtractedText because this route is strictly candidate-owner only.
  const profile = await CandidateProfile.findOne({ userId: req.user._id }).select(
    '+resumeExtractedText'
  );

  res.json({ profile: profile ? profile.toJSON() : null });
});

export const updateMyProfile = asyncHandler(async (req, res) => {
  const {
    headline,
    summary,
    skills,
    yearsOfExperience,
    education,
    experience,
    projects,
  } = req.body;

  const profile = await CandidateProfile.findOneAndUpdate(
    { userId: req.user._id },
    {
      $set: {
        headline,
        summary,
        skills,
        yearsOfExperience,
        education,
        experience,
        projects,
        reviewedAt: new Date(),
        // Clear cached vector so next match reflects reviewed skills/experience/projects
        embedding: [],
      },
      $setOnInsert: { userId: req.user._id },
    },
    { new: true, upsert: true, runValidators: true }
  ).select('+resumeExtractedText');

  res.json({
    profile: profile.toJSON(),
    message: 'Profile saved and marked as reviewed.',
  });
});

export const uploadResume = asyncHandler(async (req, res) => {
  const { buffer, originalname, mimetype, size } = req.file;

  // Stream file buffer to internal ML service; raw file bytes are never persisted.
  const parsed = await parseResumeWithML({ buffer, originalname, mimetype });

  const profile = await CandidateProfile.findOneAndUpdate(
    { userId: req.user._id },
    {
      $set: {
        summary: parsed.summary || '',
        skills: parsed.skills || [],
        yearsOfExperience: parsed.yearsOfExperience ?? 0,
        education: parsed.education || [],
        experience: parsed.experience || [],
        projects: parsed.projects || [],
        resumeExtractedText: parsed.extractedText || '',
        parsingWarnings: parsed.warnings || [],
        reviewedAt: null, // Require candidate review after every fresh upload
        embedding: [],
        resumeMeta: {
          originalFileName: originalname.slice(0, 255),
          fileType: parsed.fileType,
          fileSizeBytes: size,
          pageCount: parsed.pageCount || 1,
          parsedAt: new Date(),
        },
      },
      $setOnInsert: { userId: req.user._id },
    },
    { new: true, upsert: true, runValidators: true }
  ).select('+resumeExtractedText');

  res.status(200).json({
    profile: profile.toJSON(),
    warnings: parsed.warnings || [],
    message:
      'Resume parsed successfully. Please review and correct the extracted details before saving.',
  });
});

export const deleteResumeData = asyncHandler(async (req, res) => {
  const profile = await CandidateProfile.findOneAndUpdate(
    { userId: req.user._id },
    {
      $set: {
        resumeExtractedText: '',
        parsingWarnings: [],
      },
      $unset: { resumeMeta: 1 },
    },
    { new: true }
  ).select('+resumeExtractedText');

  res.json({
    profile: profile ? profile.toJSON() : null,
    message: 'Extracted resume text and metadata removed.',
  });
});
