export function GlassCard({ children, className = '', ...props }) {
  return (
    <div className={`glass-surface p-6 ${className}`} {...props}>
      {children}
    </div>
  );
}
