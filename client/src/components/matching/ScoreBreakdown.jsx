import { motion } from 'framer-motion';
import { Badge } from '../ui/Badge';
import { ScoreRing } from '../ui/ScoreRing';

function formatWeightPct(weight) {
  return `${Math.round((weight || 0) * 100)}%`;
}

export function ScoreBreakdown({ match, compact = false, className = '' }) {
  if (!match) return null;

  const {
    totalScore,
    components,
    matchedSkills = [],
    missingSkills = [],
    reasons = [],
    modelName,
    trigger,
    computedAt,
  } = match;

  const rows = [
    {
      key: 'skillOverlap',
      label: 'Required-skill overlap',
      score: components?.skillOverlap?.score ?? 0,
      weight: components?.skillOverlap?.weight ?? 0.5,
      weighted: components?.skillOverlap?.weighted ?? 0,
      detail: `${components?.skillOverlap?.matchedCount ?? 0} / ${components?.skillOverlap?.requiredCount ?? 0} skills`,
      barClass: 'bg-primary',
    },
    {
      key: 'semanticSimilarity',
      label: 'Embedding cosine similarity',
      score: components?.semanticSimilarity?.score ?? 0,
      weight: components?.semanticSimilarity?.weight ?? 0.35,
      weighted: components?.semanticSimilarity?.weighted ?? 0,
      detail: `cosine ${(components?.semanticSimilarity?.rawCosine ?? 0).toFixed(2)}`,
      barClass: 'bg-accent',
    },
    {
      key: 'experienceFit',
      label: 'Experience fit',
      score: components?.experienceFit?.score ?? 0,
      weight: components?.experienceFit?.weight ?? 0.15,
      weighted: components?.experienceFit?.weighted ?? 0,
      detail: `${components?.experienceFit?.candidateYears ?? 0} / ${components?.experienceFit?.minRequiredYears ?? 0} yrs`,
      barClass: 'bg-secondary',
    },
  ];

  return (
    <div className={`space-y-5 ${className}`}>
      {/* Header with ScoreRing */}
      <div className="flex flex-wrap items-center gap-5">
        <ScoreRing
          score={totalScore}
          size={compact ? 'md' : 'lg'}
          label="Match"
        />

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-semibold text-text">
              Transparent Match Breakdown
            </h3>
            {trigger && (
              <Badge tone={trigger === 'rescore' ? 'accent' : 'primary'} size="sm">
                {trigger === 'rescore' ? 'Re-scored' : 'Snapshot on apply'}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted">
            Formula:{' '}
            {rows.map((r) => `${formatWeightPct(r.weight)} ${r.label.split(' ')[0]}`).join(' + ')}
          </p>
          {computedAt && (
            <p className="text-[11px] text-muted">
              Scored at {new Date(computedAt).toLocaleString('en-IN')}
              {modelName ? ` · ${modelName}` : ''}
            </p>
          )}
        </div>
      </div>

      {/* Component Bars */}
      <div className="space-y-3.5">
        {rows.map((row) => {
          const pct = Math.max(0, Math.min(100, Number(row.score) || 0));
          return (
            <div key={row.key} className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-text">
                  {row.label}{' '}
                  <span className="font-normal text-muted">
                    ({formatWeightPct(row.weight)} weight · {row.detail})
                  </span>
                </span>
                <span className="tabular-nums text-text">
                  <strong className="font-semibold">{pct.toFixed(1)}%</strong>{' '}
                  <span className="text-muted">→ +{row.weighted.toFixed(1)} pts</span>
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${pct}%` }}
                  transition={{ duration: 0.55, ease: [0.2, 0.8, 0.2, 1] }}
                  className={`h-full rounded-full ${row.barClass}`}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Matched & Missing Skills */}
      <div className="grid gap-4 border-t border-glass-border pt-4 sm:grid-cols-2">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200">
            Matched skills ({matchedSkills.length})
          </p>
          {matchedSkills.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {matchedSkills.map((skill) => (
                <Badge key={skill} tone="success" size="sm">
                  {skill}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted">None of the required skills matched yet.</p>
          )}
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-200">
            Missing skills ({missingSkills.length})
          </p>
          {missingSkills.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {missingSkills.map((skill) => (
                <Badge key={skill} tone="warning" size="sm">
                  {skill}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted">All required skills matched!</p>
          )}
        </div>
      </div>

      {/* Plain-English Reasons */}
      {!compact && reasons.length > 0 && (
        <div className="space-y-2 border-t border-glass-border pt-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">
            Why this score?
          </p>
          <ul className="space-y-1 text-xs leading-relaxed text-muted">
            {reasons.map((reason, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="text-[11px] leading-relaxed text-muted/90">
        Advisory only — never auto-rejects anyone. Computed from skills, experience
        descriptions, and projects only (name, contact details, college name, and
        other personal information excluded).
      </p>
    </div>
  );
}
