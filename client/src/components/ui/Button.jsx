const VARIANTS = {
  primary:
    'bg-primary text-on-primary hover:bg-primary-hover border border-teal-300/40 shadow-lg shadow-teal-500/20',
  secondary:
    'bg-white/10 text-text hover:bg-white/15 border border-glass-border hover:border-glass-border-strong',
  ghost:
    'bg-transparent text-muted hover:text-text hover:bg-white/10 border border-transparent',
  danger:
    'bg-danger/15 text-red-200 hover:bg-danger/25 border border-danger/35',
  accent:
    'bg-accent text-on-accent hover:bg-accent-hover border border-amber-300/40 shadow-lg shadow-amber-500/20',
};

const SIZES = {
  sm: 'px-3 py-1.5 text-xs rounded-lg',
  md: 'px-4 py-2.5 text-sm rounded-xl',
  lg: 'px-6 py-3 text-sm rounded-xl',
};

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  isLoading = false,
  leftIcon = null,
  rightIcon = null,
  className = '',
  disabled,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={`inline-flex items-center justify-center gap-2 font-medium transition-all duration-subtle active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100 ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {isLoading ? (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      ) : (
        leftIcon
      )}
      <span>{children}</span>
      {!isLoading && rightIcon}
    </button>
  );
}
