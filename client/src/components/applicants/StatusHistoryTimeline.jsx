import { APP_STATUS_TONES } from '../../utils/stages';
import { Badge } from '../ui/Badge';

export function StatusHistoryTimeline({ history = [], showActor = true }) {
  if (!Array.isArray(history) || history.length === 0) {
    return (
      <p className="text-xs text-muted">No status changes recorded yet.</p>
    );
  }

  const ordered = [...history].reverse();

  return (
    <ol className="space-y-3" aria-label="Application status history">
      {ordered.map((entry, idx) => {
        const actorName =
          typeof entry.changedBy === 'object' && entry.changedBy?.name
            ? entry.changedBy.name
            : null;
        const actorRole =
          typeof entry.changedBy === 'object' && entry.changedBy?.role
            ? entry.changedBy.role
            : null;

        return (
          <li
            key={`${entry.status}-${entry.changedAt}-${idx}`}
            className="relative flex items-start gap-3 pl-5"
          >
            {/* Vertical connector */}
            {idx < ordered.length - 1 && (
              <span
                className="absolute left-[7px] top-4 h-[calc(100%+4px)] w-px bg-glass-border"
                aria-hidden="true"
              />
            )}
            {/* Timeline dot */}
            <span
              className={`absolute left-0 top-1.5 h-3.5 w-3.5 rounded-full border-2 border-bg ${
                entry.isUndo
                  ? 'bg-warning'
                  : entry.status === 'Offered'
                  ? 'bg-success'
                  : entry.status === 'Rejected'
                  ? 'bg-danger'
                  : 'bg-accent'
              }`}
              aria-hidden="true"
            />

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                {entry.previousStatus && (
                  <>
                    <Badge tone={APP_STATUS_TONES[entry.previousStatus] || 'neutral'} size="sm">
                      {entry.previousStatus}
                    </Badge>
                    <span className="text-xs text-muted" aria-hidden="true">
                      →
                    </span>
                  </>
                )}
                <Badge tone={APP_STATUS_TONES[entry.status] || 'neutral'} size="sm" dot>
                  {entry.status}
                </Badge>
                {entry.isUndo && (
                  <Badge tone="warning" size="sm">
                    Undo
                  </Badge>
                )}
              </div>

              {entry.note && (
                <p className="text-xs leading-relaxed text-text/90">
                  {entry.note}
                </p>
              )}

              <p className="text-[11px] text-muted">
                {new Date(entry.changedAt).toLocaleString('en-IN')}
                {showActor && actorName ? ` · by ${actorName}${actorRole ? ` (${actorRole})` : ''}` : ''}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
