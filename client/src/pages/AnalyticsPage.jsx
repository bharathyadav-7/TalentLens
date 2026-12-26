import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { analyticsApi } from '../api/analytics.api';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Skeleton,
} from '../components/ui';
import { STAGE_COLORS } from '../utils/stages';

const TOOLTIP_STYLE = {
  backgroundColor: 'rgba(17, 24, 48, 0.96)',
  border: '1px solid rgba(255, 255, 255, 0.14)',
  borderRadius: '12px',
  color: '#f8fafc',
  fontSize: '12px',
};

export function AnalyticsPage() {
  const navigate = useNavigate();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['analytics-overview'],
    queryFn: () => analyticsApi.getOverview(),
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-64" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} variant="card" className="h-24" />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton variant="card" className="h-80" />
          <Skeleton variant="card" className="h-80" />
        </div>
      </div>
    );
  }

  if (isError) {
    return <ErrorState message={error?.message} onRetry={refetch} />;
  }

  const {
    summary = {
      totalJobs: 0,
      openJobs: 0,
      totalApplications: 0,
      avgMatchScore: 0,
      offeredCount: 0,
    },
    applicationsPerJob = [],
    stageFunnel = [],
    missingSkills = [],
  } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-text">Hiring Analytics</h1>
          <p className="mt-1 text-sm text-muted">
            Live pipeline insights across your posted jobs, stages, and skill gaps.
          </p>
        </div>
        <Link to="/recruiter/dashboard">
          <Button variant="secondary" size="sm">
            Back to dashboard
          </Button>
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card variant="subtle" padding="sm" className="space-y-1">
          <p className="text-xs font-medium text-muted">Total Jobs</p>
          <p className="text-2xl font-bold tabular-nums text-text">
            {summary.totalJobs}
          </p>
          <p className="text-xs text-muted">{summary.openJobs} currently open</p>
        </Card>

        <Card variant="subtle" padding="sm" className="space-y-1">
          <p className="text-xs font-medium text-muted">Total Applications</p>
          <p className="text-2xl font-bold tabular-nums text-text">
            {summary.totalApplications}
          </p>
          <p className="text-xs text-muted">Across all your roles</p>
        </Card>

        <Card variant="subtle" padding="sm" className="space-y-1">
          <p className="text-xs font-medium text-muted">Avg Match Score</p>
          <p className="text-2xl font-bold tabular-nums text-accent">
            {summary.totalApplications > 0 ? summary.avgMatchScore.toFixed(1) : '—'}
          </p>
          <p className="text-xs text-muted">50 / 35 / 15 formula</p>
        </Card>

        <Card variant="subtle" padding="sm" className="space-y-1">
          <p className="text-xs font-medium text-muted">Offers Extended</p>
          <p className="text-2xl font-bold tabular-nums text-success">
            {summary.offeredCount}
          </p>
          <p className="text-xs text-muted">Human-approved outcomes</p>
        </Card>
      </div>

      {summary.totalApplications === 0 ? (
        <EmptyState
          title="No application data yet"
          description="Once candidates apply to your open jobs, your applications per job, stage funnel, and top missing skills charts will populate automatically."
          actionLabel="Manage your jobs"
          onAction={() => navigate('/recruiter/dashboard')}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Applications per Job */}
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-text">
                  Applications per Job
                </h2>
                <p className="text-xs text-muted">
                  Hover a bar to inspect total applicants and average match score.
                </p>
              </div>
              <Badge tone="primary" size="sm">
                {applicationsPerJob.length} jobs
              </Badge>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={applicationsPerJob}
                  margin={{ top: 8, right: 12, left: -12, bottom: 28 }}
                >
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                  <XAxis
                    dataKey="shortTitle"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                    angle={-20}
                    textAnchor="end"
                    interval={0}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(val, name) =>
                      name === 'applications'
                        ? [val, 'Applications']
                        : [`${val}`, 'Avg Score']
                    }
                    labelFormatter={(_label, payload) =>
                      payload?.[0]?.payload?.title || ''
                    }
                  />
                  <Bar
                    dataKey="applications"
                    fill="#6366f1"
                    radius={[8, 8, 0, 0]}
                    maxBarSize={48}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Stage Funnel */}
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-text">
                  Stage Funnel
                </h2>
                <p className="text-xs text-muted">
                  Current distribution of candidates across hiring stages.
                </p>
              </div>
              <Badge tone="accent" size="sm">
                Live counts
              </Badge>
            </div>

            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stageFunnel}
                  margin={{ top: 8, right: 12, left: -12, bottom: 10 }}
                >
                  <CartesianGrid stroke="rgba(255,255,255,0.08)" vertical={false} />
                  <XAxis
                    dataKey="stage"
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#94a3b8', fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    formatter={(val) => [val, 'Applicants']}
                  />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]} maxBarSize={52}>
                    {stageFunnel.map((entry) => (
                      <Cell
                        key={entry.stage}
                        fill={STAGE_COLORS[entry.stage] || '#6366f1'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Most Common Missing Skills */}
          <Card className="space-y-4 lg:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-text">
                  Most Common Missing Skills
                </h2>
                <p className="text-xs text-muted">
                  Top required skills missing across submitted applications (aggregated from match snapshots).
                </p>
              </div>
              <Badge tone="warning" size="sm">
                Top {missingSkills.length}
              </Badge>
            </div>

            {missingSkills.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">
                Every applicant matched all required skills so far!
              </p>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={missingSkills}
                    layout="vertical"
                    margin={{ top: 6, right: 24, left: 24, bottom: 6 }}
                  >
                    <CartesianGrid stroke="rgba(255,255,255,0.08)" horizontal={false} />
                    <XAxis
                      type="number"
                      allowDecimals={false}
                      tick={{ fill: '#94a3b8', fontSize: 11 }}
                    />
                    <YAxis
                      type="category"
                      dataKey="skill"
                      width={110}
                      tick={{ fill: '#f8fafc', fontSize: 12 }}
                    />
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      formatter={(val) => [val, 'Missing in applications']}
                    />
                    <Bar
                      dataKey="count"
                      fill="#fbbf24"
                      radius={[0, 8, 8, 0]}
                      maxBarSize={26}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
