import { Router } from 'express';
import { getRecruiterAnalyticsOverview } from '../controllers/analytics.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRole } from '../middleware/role.middleware.js';

const router = Router();

router.get(
  '/overview',
  requireAuth,
  requireRole('recruiter'),
  getRecruiterAnalyticsOverview
);

export default router;
