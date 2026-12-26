const TONES = {
  primary: 'bg-primary/20 text-teal-200 border-primary/40',
  secondary: 'bg-secondary/20 text-blue-200 border-secondary/40',
  accent: 'bg-accent/20 text-amber-200 border-accent/40',
  success: 'bg-success/15 text-emerald-200 border-emerald-400/35',
  warning: 'bg-warning/15 text-amber-200 border-amber-400/35',
  danger: 'bg-danger/15 text-red-200 border-red-400/35',
  neutral: 'bg-white/10 text-muted border-glass-border',
};

const DOT_COLORS = {
  primary: 'bg-primary',
  secondary: 'bg-secondary',
  accent: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  neutral: 'bg-muted',
};

const SIZES = {
  sm: 'px-2 py-0.5 text-[11px]',
  md: 'px-2.5 py-0.5 text-xs',
};

export function Badge({
  children,
  tone = 'neutral',
  size = 'md',
  dot = false,
  className = '',
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap ${TONES[tone] || TONES.neutral} ${SIZES[size] || SIZES.md} ${className}`}
    >
      {dot && (
        <span
          className={`h-1.5 w-1.5 rounded-full ${DOT_COLORS[tone] || DOT_COLORS.neutral}`}
          aria-hidden="true"
        />
      )}
      {children}
    </span>
  );
}
