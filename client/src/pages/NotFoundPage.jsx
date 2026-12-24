import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { GlassCard } from '../components/ui/GlassCard';

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-md py-12 text-center">
      <GlassCard className="space-y-4">
        <p className="text-sm font-semibold uppercase tracking-widest text-accent">
          404
        </p>
        <h1 className="text-2xl font-bold text-text">Page not found</h1>
        <p className="text-sm text-muted">
          The page you are looking for does not exist or has been moved.
        </p>
        <Link to="/" className="inline-block">
          <Button variant="secondary">Back to home</Button>
        </Link>
      </GlassCard>
    </div>
  );
}
