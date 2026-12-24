const TONES = {
  primary: 'bg-primary/20 text-indigo-200 border-indigo-400/30',
  secondary: 'bg-secondary/20 text-purple-200 border-purple-400/30',
  accent: 'bg-accent/15 text-cyan-200 border-cyan-400/30',
  success: 'bg-success/15 text-emerald-200 border-emerald-400/30',
  warning: 'bg-warning/15 text-amber-200 border-amber-400/30',
  danger: 'bg-danger/15 text-red-200 border-red-400/30',
  neutral: 'bg-white/10 text-muted border-glass-border',
};

export function Badge({ children, tone = 'neutral', className = '' }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
