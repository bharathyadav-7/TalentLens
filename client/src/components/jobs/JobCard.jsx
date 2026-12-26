import { Link } from 'react-router-dom';
import {
  EMPLOYMENT_TYPE_LABELS,
  STATUS_TONES,
  WORK_MODE_LABELS,
  formatExperience,
  formatRelativeDate,
  formatSalary,
} from '../../utils/formatters';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';

export function JobCard({ job, showStatus = false }) {
  const salary = formatSalary(job.salaryRange);
  const visibleSkills = job.requiredSkills?.slice(0, 4) || [];
  const extraCount = Math.max(0, (job.requiredSkills?.length || 0) - 4);

  return (
    <Link to={`/jobs/${job.id}`} className="block h-full focus:outline-none">
      <Card
        variant="interactive"
        className="flex h-full flex-col justify-between gap-4"
      >
        <div className="space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="truncate text-base font-semibold text-text">
                {job.title}
              </h3>
              <p className="mt-0.5 truncate text-sm text-muted">
                {job.company} · {job.location}
              </p>
            </div>
            {showStatus && (
              <Badge tone={STATUS_TONES[job.status] || 'neutral'} size="sm" dot>
                {job.status}
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            <Badge tone="accent" size="sm">
              {WORK_MODE_LABELS[job.workMode] || job.workMode}
            </Badge>
            <Badge tone="secondary" size="sm">
              {EMPLOYMENT_TYPE_LABELS[job.employmentType] || job.employmentType}
            </Badge>
            <Badge tone="neutral" size="sm">
              {formatExperience(job.minYearsExperience)}
            </Badge>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {visibleSkills.map((skill) => (
              <Badge key={skill} tone="primary" size="sm">
                {skill}
              </Badge>
            ))}
            {extraCount > 0 && (
              <Badge tone="neutral" size="sm">
                +{extraCount} more
              </Badge>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-glass-border pt-3 text-xs text-muted">
          <span className="truncate font-medium text-text">
            {salary || 'Salary undisclosed'}
          </span>
          <span className="shrink-0">{formatRelativeDate(job.createdAt)}</span>
        </div>
      </Card>
    </Link>
  );
}
