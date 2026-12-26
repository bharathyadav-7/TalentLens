import { Router } from 'express';
import {
  getMyApplications,
  rescoreApplication,
  undoApplicationStatus,
  updateApplicationStatus,
  updateRecruiterNotes,
} from '../controllers/application.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  applicationIdParamSchema,
  undoApplicationStatusSchema,
  updateApplicationStatusSchema,
  updateRecruiterNotesSchema,
} from '../schemas/application.schema.js';

const router = Router();

router.get('/mine', requireAuth, requireRole('candidate'), getMyApplications);

router.patch(
  '/:id/status',
  requireAuth,
  requireRole('recruiter'),
  validate(updateApplicationStatusSchema),
  updateApplicationStatus
);

router.post(
  '/:id/undo-status',
  requireAuth,
  requireRole('recruiter'),
  validate(undoApplicationStatusSchema),
  undoApplicationStatus
);

router.patch(
  '/:id/notes',
  requireAuth,
  requireRole('recruiter'),
  validate(updateRecruiterNotesSchema),
  updateRecruiterNotes
);

router.post(
  '/:id/rescore',
  requireAuth,
  requireRole('recruiter'),
  validate(applicationIdParamSchema),
  rescoreApplication
);

export default router;
