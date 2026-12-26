import { Router } from 'express';
import {
  deleteResumeData,
  getMyProfile,
  updateMyProfile,
  uploadResume,
} from '../controllers/profile.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';
import { handleResumeUpload } from '../middleware/upload.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { updateProfileSchema } from '../schemas/profile.schema.js';

const router = Router();

// Strictly candidate-only: resumeExtractedText is never exposed to recruiters
router.use(requireAuth, requireRole('candidate'));

router.get('/me', getMyProfile);
router.put('/me', validate(updateProfileSchema), updateMyProfile);
router.post('/resume', handleResumeUpload, uploadResume);
router.delete('/resume', deleteResumeData);

export default router;
