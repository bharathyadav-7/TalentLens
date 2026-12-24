import { Router } from 'express';
import { requireAuth } from '../middleware/auth.middleware.js';
import { requireRole, requireSelfParam } from '../middleware/role.middleware.js';

const router = Router();

// Phase 1 RBAC and ownership verification routes
router.get('/candidate', requireAuth, requireRole('candidate'), (req, res) => {
  res.json({
    message: 'Candidate access granted',
    user: req.user.toJSON(),
  });
});

router.get('/recruiter', requireAuth, requireRole('recruiter'), (req, res) => {
  res.json({
    message: 'Recruiter access granted',
    user: req.user.toJSON(),
  });
});

router.get(
  '/users/:userId',
  requireAuth,
  requireSelfParam('userId'),
  (req, res) => {
    res.json({
      message: 'Ownership access granted',
      user: req.user.toJSON(),
    });
  }
);

export default router;
