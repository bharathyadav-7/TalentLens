import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { applicationsApi } from '../api/applications.api';
import { jobsApi } from '../api/jobs.api';
import { profileApi } from '../api/profile.api';
import { JobCard } from '../components/jobs/JobCard';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  ScoreRing,
  Skeleton,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { APP_STATUS_TONES } from '../utils/stages';

export function CandidateDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [quickQuery, setQuickQuery] = useState('');

  const { data: profileData } = useQuery({
    queryKey: ['profile-me'],
    queryFn: () => profileApi.getMe(),
  });
  const profile = profileData?.profile;

  const { data: myAppsData } = useQuery({
    queryKey: ['my-applications'],
    queryFn: () => applicationsApi.listMine(),
  });
  const myApps = myAppsData?.items || [];

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['jobs', { page: 1, limit: 4, sort: 'newest' }],
    queryFn: () => jobsApi.list({ page: 1, limit: 4, sort: 'newest' }),
  });

  const handleSearch = (e) => {
    e.preventDefault();
    const trimmed = quickQuery.trim();
    navigate(trimmed ? `/jobs?q=${encodeURIComponent(trimmed)}` : '/jobs');
  };

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-text">Candidate Dashboard</h1>
          <p className="mt-1 text-sm text-muted">
            Welcome back, <span className="text-text">{user.name}</span>.
            Discover open roles and prepare for transparent matching.
          </p>
        </div>
        <Link to="/jobs">
          <Button>Browse all jobs</Button>
        </Link>
      </div>

      {/* Overview Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card variant="subtle" padding="sm" className="space-y-1">
          <p className="text-xs font-medium text-muted">Open roles right now</p>
          <p className="text-2xl font-bold tabular-nums text-text">
            {isLoading ? '—' : data?.pagination?.total ?? 0}
          </p>
          <p className="text-xs text-muted">Live from MongoDB</p>
        </Card>

        <Link to="/candidate/profile" className="block">
          <Card variant="interactive" padding="sm" className="h-full space-y-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted">Resume & Profile</p>
              <Badge
                tone={
                  profile?.reviewedAt
                    ? 'success'
                    : profile?.resumeMeta
                    ? 'warning'
                    : 'neutral'
                }
                size="sm"
                dot
              >
                {profile?.reviewedAt
                  ? 'Reviewed'
                  : profile?.resumeMeta
                  ? 'Review'
                  : 'Upload'}
              </Badge>
            </div>
            <p className="text-sm font-semibold text-text">
              {profile?.skills?.length
                ? `${profile.skills.length} skills added`
                : 'Not uploaded yet'}
            </p>
            <p className="text-xs text-accent">
              {profile?.resumeMeta ? 'Edit parsed details →' : 'Upload PDF / DOCX →'}
            </p>
          </Card>
        </Link>

        <Card variant="subtle" padding="sm" className="space-y-1">
          <p className="text-xs font-medium text-muted">Applications</p>
          <p className="text-2xl font-bold tabular-nums text-text">
            {myApps.length}
          </p>
          <p className="text-xs text-muted">
            {myApps.length === 0
              ? 'Apply to open roles to save match snapshots'
              : 'Snapshots saved on apply'}
          </p>
        </Card>
      </div>

      {/* Quick Search */}
      <Card className="space-y-3">
        <h2 className="text-base font-semibold text-text">Find your next role</h2>
        <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row">
          <input
            type="search"
            value={quickQuery}
            onChange={(e) => setQuickQuery(e.target.value)}
            placeholder="Search by title, skill, company, or location..."
            className="flex-1 rounded-xl border border-glass-border bg-white/5 px-4 py-2.5 text-sm text-text placeholder:text-muted/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
          />
          <Button type="submit">Search jobs</Button>
        </form>
      </Card>

      {/* My Applications */}
      {myApps.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-text">Your Applications</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {myApps.map((app) => (
              <Link
                key={app.id}
                to={app.job ? `/jobs/${app.job.id}` : '/jobs'}
                className="block"
              >
                <Card
                  variant="interactive"
                  padding="sm"
                  className="flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="truncate font-semibold text-text">
                      {app.job?.title || 'Job posting'}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {app.job?.company} · {app.job?.location}
                    </p>
                    <Badge tone={APP_STATUS_TONES[app.status] || 'primary'} size="sm" dot>
                      {app.status}
                    </Badge>
                  </div>
                  <ScoreRing score={app.matchSnapshot?.totalScore ?? 0} size="sm" />
                </Card>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Latest Open Jobs */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-text">Latest open jobs</h2>
          <Link to="/jobs" className="text-sm text-accent hover:underline">
            View all →
          </Link>
        </div>

        {isLoading ? (
          <div className="grid gap-5 md:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} variant="card" className="h-44" />
            ))}
          </div>
        ) : isError ? (
          <ErrorState message={error?.message} onRetry={refetch} />
        ) : data?.items?.length === 0 ? (
          <EmptyState
            title="No open jobs yet"
            description="When recruiters publish open roles, they will appear here automatically."
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {data.items.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
