import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { jobsApi } from '../api/jobs.api';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Modal,
  Pagination,
  Skeleton,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  STATUS_TONES,
  WORK_MODE_LABELS,
  formatExperience,
  formatRelativeDate,
} from '../utils/formatters';

const STATUS_TABS = [
  { key: '', label: 'All' },
  { key: 'open', label: 'Open' },
  { key: 'draft', label: 'Drafts' },
  { key: 'closed', label: 'Closed' },
];

export function RecruiterDashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [statusFilter, setStatusFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [page, setPage] = useState(1);
  const [jobToDelete, setJobToDelete] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQ(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const queryParams = {
    status: statusFilter || undefined,
    q: debouncedQ || undefined,
    page,
    limit: 6,
  };

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['my-jobs', queryParams],
    queryFn: () => jobsApi.listMine(queryParams),
    placeholderData: (prev) => prev,
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ['my-jobs'] });
    queryClient.invalidateQueries({ queryKey: ['jobs'] });
  };

  const statusMutation = useMutation({
    mutationFn: ({ id, action }) =>
      action === 'close' ? jobsApi.close(id) : jobsApi.reopen(id),
    onSuccess: (res) => {
      refreshAll();
      toast({
        type: 'success',
        title: res.job.status === 'closed' ? 'Job closed' : 'Job reopened',
        message: `"${res.job.title}" is now ${res.job.status}.`,
      });
    },
    onError: (err) => {
      toast({ type: 'error', title: 'Update failed', message: err.message });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => jobsApi.remove(id),
    onSuccess: () => {
      setJobToDelete(null);
      refreshAll();
      toast({
        type: 'info',
        title: 'Job deleted',
        message: 'Removed from your postings.',
      });
    },
    onError: (err) => {
      toast({ type: 'error', title: 'Delete failed', message: err.message });
    },
  });

  const stats = data?.stats || { total: 0, open: 0, closed: 0, draft: 0 };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-text">Recruiter Dashboard</h1>
          <p className="mt-1 text-sm text-muted">
            Welcome back, <span className="text-text">{user.name}</span>. Manage
            your job postings below.
          </p>
        </div>
        <Link to="/recruiter/jobs/new">
          <Button>+ Post a Job</Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Total jobs', value: stats.total, tone: 'primary' },
          { label: 'Open', value: stats.open, tone: 'success' },
          { label: 'Drafts', value: stats.draft, tone: 'warning' },
          { label: 'Closed', value: stats.closed, tone: 'danger' },
        ].map((stat) => (
          <Card key={stat.label} variant="subtle" padding="sm" className="space-y-1">
            <p className="text-xs font-medium text-muted">{stat.label}</p>
            <div className="flex items-center justify-between">
              <p className="text-2xl font-bold tabular-nums text-text">
                {stat.value}
              </p>
              <Badge tone={stat.tone} size="sm" dot>
                {stat.label}
              </Badge>
            </div>
          </Card>
        ))}
      </div>

      {/* Filter Tabs + Search */}
      <Card variant="subtle" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by status">
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.label}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setStatusFilter(tab.key);
                    setPage(1);
                  }}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors duration-subtle ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'bg-white/5 text-muted hover:text-text'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search your jobs..."
            aria-label="Search your jobs"
            className="w-full rounded-xl border border-glass-border bg-white/5 px-3.5 py-2 text-sm text-text placeholder:text-muted/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30 sm:w-64"
          />
        </div>

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-20 w-full rounded-xl" />
            ))}
          </div>
        ) : isError ? (
          <ErrorState message={error?.message} onRetry={refetch} />
        ) : data?.items?.length === 0 ? (
          <EmptyState
            title={
              statusFilter || debouncedQ
                ? 'No matching postings'
                : 'No jobs posted yet'
            }
            description={
              statusFilter || debouncedQ
                ? 'Try changing the status tab or clearing your search.'
                : 'Create your first role to start building your hiring pipeline.'
            }
            actionLabel={!(statusFilter || debouncedQ) ? 'Post your first job' : 'Clear filters'}
            onAction={() => {
              if (statusFilter || debouncedQ) {
                setStatusFilter('');
                setSearchInput('');
                setDebouncedQ('');
              } else {
                navigate('/recruiter/jobs/new');
              }
            }}
          />
        ) : (
          <div className="space-y-3">
            {data.items.map((job) => (
              <div
                key={job.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-glass-border bg-white/[0.03] p-4 transition-colors duration-subtle hover:border-glass-border-strong sm:flex-row sm:items-center"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/jobs/${job.id}`}
                      className="truncate text-base font-semibold text-text hover:text-accent"
                    >
                      {job.title}
                    </Link>
                    <Badge tone={STATUS_TONES[job.status] || 'neutral'} size="sm" dot>
                      {job.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted">
                    {job.company} · {job.location} ·{' '}
                    {WORK_MODE_LABELS[job.workMode] || job.workMode} ·{' '}
                    {formatExperience(job.minYearsExperience)} · Posted{' '}
                    {formatRelativeDate(job.createdAt)}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {job.requiredSkills.slice(0, 5).map((skill) => (
                      <Badge key={skill} tone="primary" size="sm">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap gap-2">
                  <Link to={`/recruiter/jobs/${job.id}/applicants`}>
                    <Button size="sm">Applicants</Button>
                  </Link>
                  <Link to={`/jobs/${job.id}`}>
                    <Button variant="ghost" size="sm">
                      View
                    </Button>
                  </Link>
                  <Link to={`/recruiter/jobs/${job.id}/edit`}>
                    <Button variant="secondary" size="sm">
                      Edit
                    </Button>
                  </Link>
                  {job.status === 'open' ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      isLoading={statusMutation.isPending}
                      onClick={() =>
                        statusMutation.mutate({ id: job.id, action: 'close' })
                      }
                    >
                      Close
                    </Button>
                  ) : (
                    <Button
                      variant="accent"
                      size="sm"
                      isLoading={statusMutation.isPending}
                      onClick={() =>
                        statusMutation.mutate({ id: job.id, action: 'reopen' })
                      }
                    >
                      Reopen
                    </Button>
                  )}
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => setJobToDelete(job)}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            ))}

            <Pagination pagination={data.pagination} onPageChange={setPage} />
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(jobToDelete)}
        onClose={() => setJobToDelete(null)}
        title="Delete job posting?"
        description="This permanently removes the posting from MongoDB."
        footer={
          <>
            <Button variant="ghost" onClick={() => setJobToDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate(jobToDelete.id)}
            >
              Confirm delete
            </Button>
          </>
        }
      >
        <p className="text-muted">
          Delete{' '}
          <span className="font-semibold text-text">{jobToDelete?.title}</span>?
          Tip: closing a job keeps it archived while hiding it from candidates.
        </p>
      </Modal>
    </div>
  );
}
