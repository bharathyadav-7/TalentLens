import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { applicationsApi } from '../api/applications.api';
import { jobsApi } from '../api/jobs.api';
import { StatusHistoryTimeline } from '../components/applicants/StatusHistoryTimeline';
import { ScoreBreakdown } from '../components/matching/ScoreBreakdown';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  Modal,
  Skeleton,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  EMPLOYMENT_TYPE_LABELS,
  STATUS_TONES,
  WORK_MODE_LABELS,
  formatExperience,
  formatRelativeDate,
  formatSalary,
} from '../utils/formatters';
import { APP_STATUS_TONES } from '../utils/stages';

export function JobDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { toast } = useToast();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [coverNote, setCoverNote] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['job', id],
    queryFn: () => jobsApi.getById(id),
  });

  const isCandidate = user?.role === 'candidate';
  const myApplication = data?.myApplication || null;

  const {
    data: previewData,
    isLoading: previewLoading,
    isError: previewIsError,
    error: previewError,
  } = useQuery({
    queryKey: ['job-match-preview', id],
    queryFn: () => applicationsApi.previewMatch(id),
    enabled: Boolean(
      isCandidate && data?.job?.status === 'open' && !myApplication
    ),
    retry: false,
  });

  const invalidateJobs = () => {
    queryClient.invalidateQueries({ queryKey: ['job', id] });
    queryClient.invalidateQueries({ queryKey: ['jobs'] });
    queryClient.invalidateQueries({ queryKey: ['my-jobs'] });
  };

  const applyMutation = useMutation({
    mutationFn: () => applicationsApi.apply(id, coverNote.trim()),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['job', id] });
      queryClient.invalidateQueries({ queryKey: ['my-applications'] });
      setCoverNote('');
      toast({
        type: 'success',
        title: 'Application submitted',
        message: `Match snapshot saved (${res.application.matchSnapshot.totalScore.toFixed(1)}). Status: Applied.`,
      });
    },
    onError: (err) => {
      toast({ type: 'error', title: 'Could not apply', message: err.message });
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: (action) =>
      action === 'close' ? jobsApi.close(id) : jobsApi.reopen(id),
    onSuccess: (res) => {
      invalidateJobs();
      toast({
        type: 'success',
        title: res.job.status === 'closed' ? 'Job closed' : 'Job reopened',
        message: `"${res.job.title}" is now ${res.job.status}.`,
      });
    },
    onError: (err) => {
      toast({ type: 'error', title: 'Action failed', message: err.message });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => jobsApi.remove(id),
    onSuccess: () => {
      invalidateJobs();
      toast({
        type: 'info',
        title: 'Job deleted',
        message: 'The job posting has been permanently removed.',
      });
      navigate('/recruiter/dashboard', { replace: true });
    },
    onError: (err) => {
      toast({ type: 'error', title: 'Delete failed', message: err.message });
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-8 w-36" />
        <Skeleton variant="card" className="h-44" />
        <Skeleton variant="card" className="h-64" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-4">
        <Link
          to={user?.role === 'recruiter' ? '/recruiter/dashboard' : '/jobs'}
          className="inline-flex text-sm text-muted hover:text-text"
        >
          ← Back
        </Link>
        <ErrorState
          title="Job unavailable"
          message={error?.message || 'This job may have been closed or removed.'}
          onRetry={refetch}
        />
      </div>
    );
  }

  const { job, isOwner } = data;
  const salary = formatSalary(job.salaryRange);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={isOwner ? '/recruiter/dashboard' : '/jobs'}
          className="inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-text"
        >
          ← Back to {isOwner ? 'dashboard' : 'open jobs'}
        </Link>

        {isOwner && (
          <div className="flex flex-wrap gap-2">
            <Link to={`/recruiter/jobs/${job.id}/applicants`}>
              <Button size="sm">Ranked Applicants</Button>
            </Link>
            <Link to={`/recruiter/jobs/${job.id}/edit`}>
              <Button variant="secondary" size="sm">
                Edit job
              </Button>
            </Link>
            {job.status === 'open' ? (
              <Button
                variant="secondary"
                size="sm"
                isLoading={toggleStatusMutation.isPending}
                onClick={() => toggleStatusMutation.mutate('close')}
              >
                Close job
              </Button>
            ) : (
              <Button
                variant="accent"
                size="sm"
                isLoading={toggleStatusMutation.isPending}
                onClick={() => toggleStatusMutation.mutate('reopen')}
              >
                Reopen job
              </Button>
            )}
            <Button
              variant="danger"
              size="sm"
              onClick={() => setConfirmDelete(true)}
            >
              Delete
            </Button>
          </div>
        )}
      </div>

      {/* Header card */}
      <Card className="space-y-5 border-glass-border-strong">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold text-text sm:text-3xl">
                {job.title}
              </h1>
              <Badge tone={STATUS_TONES[job.status] || 'neutral'} dot>
                {job.status}
              </Badge>
              {myApplication && (
                <Badge tone="accent" dot>
                  Applied · {myApplication.status}
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted">
              <span className="font-medium text-text">{job.company}</span> ·{' '}
              {job.location} · Posted {formatRelativeDate(job.createdAt)}
            </p>
          </div>

          <div className="text-left sm:text-right">
            <p className="text-xs uppercase tracking-wider text-muted">
              Compensation
            </p>
            <p className="mt-0.5 text-base font-semibold text-text">
              {salary || 'Undisclosed'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Badge tone="accent">
            {WORK_MODE_LABELS[job.workMode] || job.workMode}
          </Badge>
          <Badge tone="secondary">
            {EMPLOYMENT_TYPE_LABELS[job.employmentType] || job.employmentType}
          </Badge>
          <Badge tone="neutral">{formatExperience(job.minYearsExperience)}</Badge>
        </div>
      </Card>

      {/* Candidate Match Breakdown & Apply Card */}
      {isCandidate && job.status === 'open' && (
        <Card className="space-y-5 border-primary/30">
          {myApplication ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Badge tone={APP_STATUS_TONES[myApplication.status] || 'primary'} dot>
                  Application submitted · Stage: {myApplication.status}
                </Badge>
                <span className="text-xs text-muted">
                  Applied {formatRelativeDate(myApplication.createdAt)}
                </span>
              </div>
              <ScoreBreakdown match={myApplication.matchSnapshot} />
              {myApplication.statusHistory?.length > 0 && (
                <div className="space-y-3 border-t border-glass-border pt-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Application Status History
                  </p>
                  <StatusHistoryTimeline
                    history={myApplication.statusHistory}
                    showActor={false}
                  />
                </div>
              )}
            </>
          ) : previewLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-6 w-52" />
              <Skeleton variant="card" className="h-36" />
            </div>
          ) : previewIsError ? (
            <div className="space-y-3">
              <p className="text-sm text-warning">
                Live match preview unavailable: {previewError?.message}
              </p>
              <Button
                isLoading={applyMutation.isPending}
                onClick={() => applyMutation.mutate()}
              >
                Retry & Apply
              </Button>
            </div>
          ) : previewData?.hasProfile === false ? (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-text">
                  See your transparent match score before applying
                </h2>
                <p className="text-sm text-muted">
                  Upload a PDF/DOCX resume or add your skills to unlock your
                  50/35/15 breakdown.
                </p>
              </div>
              <Link to="/candidate/profile">
                <Button>Complete Profile & Resume</Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-5">
              <ScoreBreakdown match={previewData?.match} />

              <div className="space-y-3 border-t border-glass-border pt-4">
                <label
                  htmlFor="coverNote"
                  className="block text-sm font-medium text-text"
                >
                  Optional cover note
                </label>
                <textarea
                  id="coverNote"
                  rows={3}
                  maxLength={1000}
                  value={coverNote}
                  onChange={(e) => setCoverNote(e.target.value)}
                  placeholder="Share why this role interests you (optional)..."
                  className="w-full rounded-xl border border-glass-border bg-white/5 px-3.5 py-2.5 text-sm text-text placeholder:text-muted/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-muted">
                    Your match snapshot is saved when you apply. You start in{' '}
                    <strong className="text-text">Applied</strong> — never auto-rejected.
                  </p>
                  <Button
                    isLoading={applyMutation.isPending}
                    onClick={() => applyMutation.mutate()}
                  >
                    Apply Now
                  </Button>
                </div>
              </div>
            </div>
          )}
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Main Description */}
        <Card className="space-y-4 lg:col-span-8">
          <h2 className="text-lg font-semibold text-text">Role Description</h2>
          <p className="whitespace-pre-line text-sm leading-7 text-muted">
            {job.description}
          </p>
        </Card>

        {/* Skills & Next Phase info */}
        <div className="space-y-5 lg:col-span-4">
          <Card variant="subtle" className="space-y-4">
            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-text">
                Required Skills{' '}
                <span className="text-xs font-normal text-muted">
                  (50% match weight)
                </span>
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {job.requiredSkills.map((skill) => (
                  <Badge key={skill} tone="primary" size="sm">
                    {skill}
                  </Badge>
                ))}
              </div>
            </div>

            {job.niceToHaveSkills?.length > 0 && (
              <div className="space-y-2 border-t border-glass-border pt-4">
                <h3 className="text-sm font-semibold text-text">
                  Nice to Have{' '}
                  <span className="text-xs font-normal text-muted">
                    (context only)
                  </span>
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {job.niceToHaveSkills.map((skill) => (
                    <Badge key={skill} tone="neutral" size="sm">
                      {skill}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </Card>

          {!user && (
            <Card variant="subtle" className="space-y-3 border-accent/25">
              <Badge tone="accent" size="sm">
                Transparent Matching
              </Badge>
              <h3 className="text-sm font-semibold text-text">
                Check your match score
              </h3>
              <p className="text-xs leading-relaxed text-muted">
                Sign in or create a candidate account to see your exact 50/35/15
                breakdown, matched skills, missing skills, and apply directly.
              </p>
              <Link to="/register" className="block pt-1">
                <Button size="sm" className="w-full">
                  Create candidate account
                </Button>
              </Link>
            </Card>
          )}
        </div>
      </div>

      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete job posting?"
        description="This permanently removes the job posting and its applications."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              isLoading={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
            >
              Delete job
            </Button>
          </>
        }
      >
        <p className="text-muted">
          Are you sure you want to delete{' '}
          <span className="font-semibold text-text">{job.title}</span>? You can
          choose <strong className="text-text">Close job</strong> instead to
          keep it archived in your dashboard.
        </p>
      </Modal>
    </div>
  );
}
