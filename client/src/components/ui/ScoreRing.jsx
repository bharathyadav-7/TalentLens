import { motion } from 'framer-motion';

const SIZE_MAP = {
  sm: { px: 64, stroke: 6, textClass: 'text-base', subClass: 'text-[9px]' },
  md: { px: 96, stroke: 8, textClass: 'text-2xl', subClass: 'text-[10px]' },
  lg: { px: 128, stroke: 10, textClass: 'text-3xl', subClass: 'text-xs' },
};

function getScoreColor(score) {
  if (score >= 75) return { stroke: 'var(--color-success)', label: 'Strong match' };
  if (score >= 50) return { stroke: 'var(--color-warning)', label: 'Moderate match' };
  return { stroke: 'var(--color-danger)', label: 'Low match' };
}

export function ScoreRing({
  score = 0,
  size = 'md',
  label,
  showUnit = false,
  className = '',
}) {
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const { px, stroke, textClass, subClass } = SIZE_MAP[size] || SIZE_MAP.md;
  const radius = (px - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference - (clamped / 100) * circumference;
  const color = getScoreColor(clamped);

  return (
    <div
      className={`inline-flex flex-col items-center gap-1.5 ${className}`}
      role="img"
      aria-label={`Match score ${clamped.toFixed(0)} out of 100 — ${color.label}`}
    >
      <div className="relative" style={{ width: px, height: px }}>
        <svg width={px} height={px} className="-rotate-90">
          <circle
            cx={px / 2}
            cy={px / 2}
            r={radius}
            fill="none"
            stroke="rgba(255, 255, 255, 0.1)"
            strokeWidth={stroke}
          />
          <motion.circle
            cx={px / 2}
            cy={px / 2}
            r={radius}
            fill="none"
            stroke={color.stroke}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: targetOffset }}
            transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className={`font-bold tabular-nums text-text ${textClass}`}>
            {Number.isInteger(clamped) ? clamped : clamped.toFixed(1)}
            {showUnit && <span className="text-xs font-medium text-muted">%</span>}
          </span>
          {label && (
            <span className={`uppercase tracking-wider text-muted ${subClass}`}>
              {label}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
