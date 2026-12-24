import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { GlassCard } from '../components/ui/GlassCard';

const WEIGHTS = [
  { label: 'Required-skill overlap', value: '50%', tone: 'primary' },
  { label: 'Embedding cosine similarity', value: '35%', tone: 'accent' },
  { label: 'Experience fit', value: '15%', tone: 'secondary' },
];

export function LandingPage() {
  const { user } = useAuth();

  const ctaPath = user
    ? user.role === 'recruiter'
      ? '/recruiter/dashboard'
      : '/candidate/dashboard'
    : '/register';

  return (
    <div className="space-y-12 py-6 sm:py-12">
      <section className="mx-auto max-w-3xl text-center">
        <Badge tone="accent" className="mb-5">
          Transparent AI Recruitment — No Black Box
        </Badge>
        <h1 className="text-4xl font-bold tracking-tight text-text sm:text-5xl">
          Hiring scores you can actually{' '}
          <span className="bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">
            explain and trust
          </span>
        </h1>
        <p className="mt-5 text-base leading-relaxed text-muted sm:text-lg">
          TalentLens breaks down every candidate–job match into clear skill
          overlap, semantic alignment, and experience fit — excluding personal
          details and never auto-rejecting anyone.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link to={ctaPath}>
            <Button className="px-6 py-3">
              {user ? 'Go to dashboard' : 'Create free account'}
            </Button>
          </Link>
          {!user && (
            <Link to="/login">
              <Button variant="secondary" className="px-6 py-3">
                Sign in
              </Button>
            </Link>
          )}
        </div>
      </section>

      <section className="grid gap-5 md:grid-cols-3">
        {WEIGHTS.map((item) => (
          <GlassCard key={item.label} className="space-y-3">
            <Badge tone={item.tone}>{item.value} weight</Badge>
            <h2 className="text-lg font-semibold text-text">{item.label}</h2>
            <p className="text-sm text-muted">
              Every score returns its exact component breakdown, matched skills,
              and missing skills.
            </p>
          </GlassCard>
        ))}
      </section>
    </div>
  );
}
