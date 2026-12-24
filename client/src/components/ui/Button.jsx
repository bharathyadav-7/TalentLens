const VARIANTS = {
  primary:
    'bg-primary text-white hover:bg-indigo-500 border border-indigo-400/30 shadow-lg shadow-indigo-500/20',
  secondary:
    'bg-white/10 text-text hover:bg-white/15 border border-glass-border',
  ghost:
    'bg-transparent text-muted hover:text-text hover:bg-white/5 border border-transparent',
  danger:
    'bg-danger/15 text-red-200 hover:bg-danger/25 border border-danger/30',
};

export function Button({
  children,
  variant = 'primary',
  type = 'button',
  isLoading = false,
  className = '',
  disabled,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-all duration-subtle disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTS[variant]} ${className}`}
      {...props}
    >
      {isLoading && (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}
