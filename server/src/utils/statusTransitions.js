export const ALL_STAGES = [
  'Applied',
  'Shortlisted',
  'Interview',
  'Offered',
  'Rejected',
];

export const ACTIVE_STAGES = ['Applied', 'Shortlisted', 'Interview'];
export const TERMINAL_STAGES = ['Offered', 'Rejected'];

const ACTIVE_INDEX = {
  Applied: 0,
  Shortlisted: 1,
  Interview: 2,
};

export function isTerminalStage(status) {
  return TERMINAL_STAGES.includes(status);
}

/**
 * Returns allowed target statuses for a normal status change (excluding undo).
 * Enforces PROJECT_SPEC.md rules:
 * - Active stages can move forward (skipping allowed), to Rejected, or one step back.
 * - Offered and Rejected are final (only undo-status endpoint can revert the last move).
 */
export function getAllowedNextStages(currentStatus) {
  if (!(currentStatus in ACTIVE_INDEX)) {
    return [];
  }

  const idx = ACTIVE_INDEX[currentStatus];
  const allowed = [];

  // One step back within active stages
  if (idx > 0) {
    allowed.push(ACTIVE_STAGES[idx - 1]);
  }

  // Any forward active stage (skipping allowed)
  for (let i = idx + 1; i < ACTIVE_STAGES.length; i += 1) {
    allowed.push(ACTIVE_STAGES[i]);
  }

  // Forward to Offered or Rejected from any active stage
  allowed.push('Offered', 'Rejected');

  return allowed;
}

export function canTransitionStatus(fromStatus, toStatus) {
  if (fromStatus === toStatus) return false;
  return getAllowedNextStages(fromStatus).includes(toStatus);
}

export function getUndoTarget(statusHistory = []) {
  if (!Array.isArray(statusHistory) || statusHistory.length === 0) {
    return null;
  }
  const last = statusHistory[statusHistory.length - 1];
  if (!last || last.isUndo || !last.previousStatus) {
    return null;
  }
  return last.previousStatus;
}
