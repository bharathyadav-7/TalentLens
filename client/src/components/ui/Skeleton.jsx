const VARIANTS = {
  line: 'h-4 w-full rounded-lg',
  circle: 'h-10 w-10 rounded-full',
  ring: 'h-24 w-24 rounded-full',
  card: 'h-32 w-full rounded-glass',
};

export function Skeleton({ variant = 'line', className = '' }) {
  return (
    <div
      className={`animate-pulse bg-white/10 ${VARIANTS[variant] || VARIANTS.line} ${className}`}
      aria-hidden="true"
    />
  );
}
