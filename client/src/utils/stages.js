export const ALL_STAGES = [
  'Applied',
  'Shortlisted',
  'Interview',
  'Offered',
  'Rejected',
];

export const ACTIVE_STAGES = ['Applied', 'Shortlisted', 'Interview'];
export const TERMINAL_STAGES = ['Offered', 'Rejected'];

export const APP_STATUS_TONES = {
  Applied: 'primary',
  Shortlisted: 'accent',
  Interview: 'secondary',
  Offered: 'success',
  Rejected: 'danger',
};

export const STAGE_COLORS = {
  Applied: '#14b8a6',
  Shortlisted: '#f59e0b',
  Interview: '#3b82f6',
  Offered: '#34d399',
  Rejected: '#f87171',
};

export function getAllowedTargets(app) {
  if (Array.isArray(app?.allowedNextStages)) {
    return app.allowedNextStages;
  }
  const idx = ACTIVE_STAGES.indexOf(app?.status);
  if (idx === -1) return [];
  const next = [];
  if (idx > 0) next.push(ACTIVE_STAGES[idx - 1]);
  for (let i = idx + 1; i < ACTIVE_STAGES.length; i += 1) {
    next.push(ACTIVE_STAGES[i]);
  }
  next.push('Offered', 'Rejected');
  return next;
}
