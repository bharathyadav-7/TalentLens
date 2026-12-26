import { Router } from 'express';
import {
  closeJob,
  createJob,
  deleteJob,
  getJobById,
  listJobs,
  listMyJobs,
  reopenJob,
  updateJob,
} from '../controllers/job.controller.js';
import {
  applyToJob,
  getRankedApplicants,
  previewJobMatch,
} from '../controllers/application.controller.js';
import { optionalAuth, requireAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { applySchema } from '../schemas/application.schema.js';
import {
  createJobSchema,
  jobIdParamSchema,
  listJobsQuerySchema,
  updateJobSchema,
} from '../schemas/job.schema.js';

const router = Router();

// Public/auth open job browse (search, filter, pagination)
router.get('/', validate(listJobsQuerySchema), listJobs);

// Recruiter-owned listing MUST come before /:id
router.get(
  '/mine',
  requireAuth,
  requireRole('recruiter'),
  validate(listJobsQuerySchema),
  listMyJobs
);

router.get(
  '/:id/match-preview',
  requireAuth,
  requireRole('candidate'),
  validate(jobIdParamSchema),
  previewJobMatch
);

router.post(
  '/:id/apply',
  requireAuth,
  requireRole('candidate'),
  validate(applySchema),
  applyToJob
);

router.get(
  '/:id/applicants',
  requireAuth,
  requireRole('recruiter'),
  validate(jobIdParamSchema),
  getRankedApplicants
);

// Job detail (open jobs public; draft/closed visible only to owner recruiter)
router.get('/:id', optionalAuth, validate(jobIdParamSchema), getJobById);

// Recruiter CRUD + close/reopen
router.post(
  '/',
  requireAuth,
  requireRole('recruiter'),
  validate(createJobSchema),
  createJob
);

router.put(
  '/:id',
  requireAuth,
  requireRole('recruiter'),
  validate(updateJobSchema),
  updateJob
);

router.patch(
  '/:id/close',
  requireAuth,
  requireRole('recruiter'),
  validate(jobIdParamSchema),
  closeJob
);

router.patch(
  '/:id/reopen',
  requireAuth,
  requireRole('recruiter'),
  validate(jobIdParamSchema),
  reopenJob
);

router.delete(
  '/:id',
  requireAuth,
  requireRole('recruiter'),
  validate(jobIdParamSchema),
  deleteJob
);

export default router;
