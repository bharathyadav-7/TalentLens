import { useState } from 'react';

export function Input({
  label,
  id,
  type = 'text',
  helperText,
  error,
  leftIcon = null,
  className = '',
  ...props
}) {
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';
  const resolvedType = isPassword && showPassword ? 'text' : type;
  const descriptionId = id && (error || helperText) ? `${id}-desc` : undefined;

  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-text">
          {label}
        </label>
      )}

      <div className="relative">
        {leftIcon && (
          <span
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
            aria-hidden="true"
          >
            {leftIcon}
          </span>
        )}

        <input
          id={id}
          type={resolvedType}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={descriptionId}
          className={`w-full rounded-xl border bg-white/5 py-2.5 text-sm text-text placeholder:text-muted/80 transition-colors duration-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 ${
            leftIcon ? 'pl-10' : 'pl-3.5'
          } ${isPassword ? 'pr-14' : 'pr-3.5'} ${
            error ? 'border-danger/70 focus:border-danger focus:ring-danger/30' : 'border-glass-border hover:border-glass-border-strong'
          } ${className}`}
          {...props}
        />

        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs font-medium text-muted transition-colors duration-subtle hover:text-text"
          >
            {showPassword ? 'Hide' : 'Show'}
          </button>
        )}
      </div>

      {error ? (
        <p id={descriptionId} className="text-xs text-red-300" role="alert">
          {error}
        </p>
      ) : helperText ? (
        <p id={descriptionId} className="text-xs text-muted">
          {helperText}
        </p>
      ) : null}
    </div>
  );
}
