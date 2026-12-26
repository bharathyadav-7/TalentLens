export function formatSalary(salaryRange) {
  if (!salaryRange) return null;
  const { min, max, currency = 'INR' } = salaryRange;
  if (min === undefined && max === undefined) return null;

  const fmt = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  });

  if (min !== undefined && max !== undefined) {
    return `${fmt.format(min)} – ${fmt.format(max)}`;
  }
  if (min !== undefined) return `From ${fmt.format(min)}`;
  return `Up to ${fmt.format(max)}`;
}

export function formatRelativeDate(isoDate) {
  if (!isoDate) return '';
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(isoDate).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatExperience(years) {
  if (!years || years === 0) return 'Fresher / 0+ yrs';
  return `${years}+ ${years === 1 ? 'yr' : 'yrs'}`;
}

export const STATUS_TONES = {
  open: 'success',
  closed: 'danger',
  draft: 'warning',
};

export const WORK_MODE_LABELS = {
  remote: 'Remote',
  hybrid: 'Hybrid',
  onsite: 'On-site',
};

export const EMPLOYMENT_TYPE_LABELS = {
  'full-time': 'Full-time',
  'part-time': 'Part-time',
  internship: 'Internship',
  contract: 'Contract',
};
