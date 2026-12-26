import { Button } from './Button';
import { Card } from './Card';

export function EmptyState({
  title = 'Nothing here yet',
  description = '',
  actionLabel,
  onAction,
  className = '',
}) {
  return (
    <Card
      variant="subtle"
      className={`flex flex-col items-center justify-center px-6 py-12 text-center ${className}`}
    >
      <div
        className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-glass-border bg-white/5 text-accent"
        aria-hidden="true"
      >
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M10.5 18a7.5 7.5 0 100-15 7.5 7.5 0 000 15z" />
        </svg>
      </div>
      <h3 className="text-base font-semibold text-text">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-md text-sm text-muted">{description}</p>
      )}
      {actionLabel && onAction && (
        <Button variant="secondary" size="sm" onClick={onAction} className="mt-5">
          {actionLabel}
        </Button>
      )}
    </Card>
  );
}
