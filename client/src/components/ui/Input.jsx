export function Input({ label, id, error, className = '', ...props }) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-text">
          {label}
        </label>
      )}
      <input
        id={id}
        className={`w-full rounded-xl border bg-white/5 px-3.5 py-2.5 text-sm text-text placeholder:text-muted transition-colors duration-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 ${
          error ? 'border-danger/70' : 'border-glass-border'
        } ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-red-300">{error}</p>}
    </div>
  );
}
