import { Button } from './Button';
import { Card } from './Card';

export function ErrorState({
  title = 'Something went wrong',
  message = 'Unable to load data right now. Please try again.',
  onRetry,
  className = '',
}) {
  return (
    <Card
      variant="subtle"
      className={`flex flex-col items-center justify-center border-danger/35 bg-danger/5 px-6 py-10 text-center ${className}`}
      role="alert"
    >
      <div
        className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl border border-danger/40 bg-danger/10 text-red-200"
        aria-hidden="true"
      >
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
        </svg>
      </div>
      <h3 className="text-base font-semibold text-text">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-red-200/90">{message}</p>
      {onRetry && (
        <Button variant="danger" size="sm" onClick={onRetry} className="mt-4">
          Try again
        </Button>
      )}
    </Card>
  );
}
