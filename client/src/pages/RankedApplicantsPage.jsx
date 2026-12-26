import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { applicationsApi } from '../api/applications.api';
import { ApplicantsKanban } from '../components/applicants/ApplicantsKanban';
import { StatusHistoryTimeline } from '../components/applicants/StatusHistoryTimeline';
import { ScoreBreakdown } from '../components/matching/ScoreBreakdown';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Modal,
  ScoreRing,
  Skeleton,
} from '../components/ui';
import { useToast } from '../context/ToastContext';
import { formatRelativeDate } from '../utils/formatters';
import { APP_STATUS_TONES, getAllowedTargets } from '../utils/stages';

export function RankedApplicantsPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [viewMode, setViewMode] = useState('kanban');
  const [selected, setSelected] = useState(null);
  const [busyAppId, setBusyAppId] = useState(null);
  const [rescoringId, setRescoringId] = useState(null);
  const [statusNote, setStatusNote] = useState('');
  const [privateNoteDraft, setPrivateNoteDraft] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['job-applicants', id],
    queryFn: () => applicationsApi.listRankedApplicants(id),
  });

  useEffect(() => {
    setPrivateNoteDraft(selected?.recruiterNotes || '');
    setStatusNote('');
  }, [selected?.id, selected?.recruiterNotes]);

  const syncUpdatedApplication = (updatedApp) => {
    queryClient.invalidateQueries({ queryKey: ['job-applicants', id] });
    queryClient.invalidateQueries({ queryKey: ['analytics-overview'] });
    queryClient.invalidateQueries({ queryKey: ['my-applications'] });
    if (selected?.id === updatedApp.id) {
      setSelected((prev) => (prev ? { ...prev, ...updatedApp } : prev));
    }
  };

  const moveStatusMutation = useMutation({
    mutationFn: ({ applicationId, status, note = '' }) =>
      applicationsApi.updateStatus(applicationId, status, note),
    onMutate: ({ applicationId }) => setBusyAppId(applicationId),
    onSuccess: (res) => {
      syncUpdatedApplication(res.application);
      setStatusNote('');
      toast({ type: 'success', title: 'Stage updated', message: res.message });
    },
    onError: (err) => {
      toast({ type: 'error', title: 'Move not allowed', message: err.message });
    },
    onSettled: () => setBusyAppId(null),
  });

  const undoStatusMutation = useMutation({
    mutationFn: (applicationId) => applicationsApi.undoStatus(applicationId),
    onMutate: (applicationId) => setBusyAppId(applicationId),
    onSuccess: (res) => {
      syncUpdatedApplication(res.application);
      toast({ type: 'info', title: 'Move undone', message: res.message });
    },
    onError: (err) => {
      toast({ type: 'error', title: 'Cannot undo', message: err.message });
    },
    onSettled: () => setBusyAppId(null),
  });

  const saveNotesMutation = useMutation({
    mutationFn: ({ applicationId, recruiterNotes }) =>
      applicationsApi.saveNotes(applicationId, recruiterNotes),
    onSuccess: (res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['job-applicants', id] });
      if (selected?.id === vars.applicationId) {
        setSelected((prev) =>
          prev ? { ...prev, recruiterNotes: res.recruiterNotes } : prev
        );
      }
      toast({ type: 'success', title: 'Note saved', message: 'Visible only to you.' });
    },
    onError: (err) => {
      toast({ type: 'error', title: 'Could not save note', message: err.message });
    },
  });

  const rescoreMutation = useMutation({
    mutationFn: (applicationId) => applicationsApi.rescore(applicationId),
    onMutate: (applicationId) => setRescoringId(applicationId),
    onSuccess: (res) => {
      syncUpdatedApplication(res.application);
      toast({
        type: 'success',
        title: 'Re-scored',
        message: `Updated match score: ${res.application.matchSnapshot.totalScore.toFixed(1)}`,
      });
    },
    onError: (err) => {
      toast({ type: 'error', title: 'Re-score failed', message: err.message });
    },
    onSettled: () => setRescoringId(null),
  });

  if (isLoading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-9 w-64" />
        <Skeleton variant="card" className="h-80" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="space-y-4">
        <Link to="/recruiter/dashboard" className="text-sm text-muted hover:text-text">
          ← Back to dashboard
        </Link>
        <ErrorState message={error?.message} onRetry={refetch} />
      </div>
    );
  }

  const { job, items = [] } = data;
  const avgScore =
    items.length > 0
      ? (
          items.reduce((sum, a) => sum + (a.matchSnapshot?.totalScore || 0), 0) /
          items.length
        ).toFixed(1)
      : '—';

  const selectedAllowed = selected ? getAllowedTargets(selected) : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link to="/recruiter/dashboard" className="text-sm text-muted hover:text-text">
            ← Back to recruiter dashboard
          </Link>
          <h1 className="mt-2 text-3xl font-bold text-text">
            Applicants Pipeline
          </h1>
          <p className="mt-1 text-sm text-muted">
            {job.title} · {job.company} · {items.length}{' '}
            {items.length === 1 ? 'applicant' : 'applicants'} · Avg score:{' '}
            <span className="font-semibold text-text">{avgScore}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Table / Kanban toggle */}
          <div
            className="inline-flex rounded-xl border border-glass-border bg-white/[0.03] p-1"
            role="tablist"
            aria-label="Applicants view mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'kanban'}
              onClick={() => setViewMode('kanban')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors duration-subtle ${
                viewMode === 'kanban'
                  ? 'bg-primary text-on-primary'
                  : 'text-muted hover:text-text'
              }`}
            >
              Kanban
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'table'}
              onClick={() => setViewMode('table')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors duration-subtle ${
                viewMode === 'table'
                  ? 'bg-primary text-on-primary'
                  : 'text-muted hover:text-text'
              }`}
            >
              Ranked Table
            </button>
          </div>

          <Link to="/recruiter/analytics">
            <Button variant="secondary" size="sm">
              Analytics
            </Button>
          </Link>
          <Link to={`/jobs/${job.id}`}>
            <Button variant="ghost" size="sm">
              View job
            </Button>
          </Link>
        </div>
      </div>

      <div className="rounded-xl border border-accent/25 bg-accent/5 px-4 py-3 text-xs leading-relaxed text-cyan-100">
        <strong>Stage rules & fairness:</strong> Active stages move forward (skipping allowed),
        to <strong>Rejected</strong>, or one step back. <strong>Offered</strong> and{' '}
        <strong>Rejected</strong> are final except for <strong>Undo</strong>. Every change is
        recorded in status history, and scores never auto-reject anyone.
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="No applicants yet"
          description="When candidates apply to this job, they will appear here ranked by their transparent match score."
        />
      ) : viewMode === 'kanban' ? (
        <ApplicantsKanban
          applicants={items}
          busyAppId={busyAppId}
          onMoveStatus={(applicationId, status) =>
            moveStatusMutation.mutate({ applicationId, status })
          }
          onUndoStatus={(applicationId) => undoStatusMutation.mutate(applicationId)}
          onInspect={(app) => setSelected(app)}
        />
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead>
                <tr className="border-b border-glass-border bg-white/[0.03] text-xs uppercase tracking-wider text-muted">
                  <th className="px-4 py-3.5 font-semibold">Rank</th>
                  <th className="px-4 py-3.5 font-semibold">Candidate</th>
                  <th className="px-4 py-3.5 font-semibold">Score</th>
                  <th className="px-4 py-3.5 font-semibold">Breakdown (50/35/15)</th>
                  <th className="px-4 py-3.5 font-semibold">Matched / Missing</th>
                  <th className="px-4 py-3.5 font-semibold">Stage</th>
                  <th className="px-4 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-glass-border">
                {items.map((app, index) => {
                  const snap = app.matchSnapshot;
                  const skill = snap?.components?.skillOverlap?.score ?? 0;
                  const sem = snap?.components?.semanticSimilarity?.score ?? 0;
                  const exp = snap?.components?.experienceFit?.score ?? 0;
                  const allowed = getAllowedTargets(app);
                  const isBusy = busyAppId === app.id;

                  return (
                    <tr
                      key={app.id}
                      className="transition-colors duration-subtle hover:bg-white/[0.03]"
                    >
                      <td className="px-4 py-4 font-semibold tabular-nums text-muted">
                        #{index + 1}
                      </td>

                      <td className="px-4 py-4">
                        <p className="font-semibold text-text">
                          {app.candidate?.name || 'Candidate'}
                        </p>
                        <p className="text-xs text-muted">
                          {app.profile?.headline || app.candidate?.email}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted">
                          Applied {formatRelativeDate(app.createdAt)} · Scored{' '}
                          {formatRelativeDate(snap?.computedAt)} (
                          {snap?.trigger === 'rescore' ? 're-scored' : 'on apply'})
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <ScoreRing score={snap?.totalScore ?? 0} size="sm" />
                      </td>

                      <td className="px-4 py-4">
                        <div className="w-40 space-y-1.5 text-[11px] text-muted">
                          <div className="flex justify-between">
                            <span>Skills</span>
                            <span className="tabular-nums text-text">{skill.toFixed(0)}%</span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                            <div className="h-full rounded-full bg-primary" style={{ width: `${skill}%` }} />
                          </div>
                          <div className="flex justify-between">
                            <span>Semantic</span>
                            <span className="tabular-nums text-text">{sem.toFixed(0)}%</span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                            <div className="h-full rounded-full bg-accent" style={{ width: `${sem}%` }} />
                          </div>
                          <div className="flex justify-between">
                            <span>Experience</span>
                            <span className="tabular-nums text-text">{exp.toFixed(0)}%</span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                            <div className="h-full rounded-full bg-secondary" style={{ width: `${exp}%` }} />
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex max-w-[190px] flex-wrap gap-1">
                          {(snap?.matchedSkills || []).slice(0, 3).map((s) => (
                            <Badge key={s} tone="success" size="sm">
                              {s}
                            </Badge>
                          ))}
                          {(snap?.missingSkills || []).slice(0, 2).map((s) => (
                            <Badge key={s} tone="warning" size="sm">
                              − {s}
                            </Badge>
                          ))}
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <div className="space-y-1.5">
                          <Badge tone={APP_STATUS_TONES[app.status] || 'neutral'} dot>
                            {app.status}
                          </Badge>
                          {allowed.length > 0 && (
                            <select
                              aria-label={`Change stage for ${app.candidate?.name || 'applicant'}`}
                              value=""
                              disabled={isBusy}
                              onChange={(e) => {
                                if (e.target.value) {
                                  moveStatusMutation.mutate({
                                    applicationId: app.id,
                                    status: e.target.value,
                                  });
                                }
                              }}
                              className="block rounded-lg border border-glass-border bg-bg-elevated px-2 py-1 text-[11px] text-text focus:border-accent focus:outline-none"
                            >
                              <option value="">Move to…</option>
                              {allowed.map((target) => (
                                <option key={target} value={target}>
                                  → {target}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-4 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setSelected(app)}
                          >
                            Details
                          </Button>
                          {app.canUndo && (
                            <Button
                              variant="secondary"
                              size="sm"
                              isLoading={isBusy}
                              onClick={() => undoStatusMutation.mutate(app.id)}
                            >
                              Undo
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            isLoading={rescoringId === app.id}
                            onClick={() => rescoreMutation.mutate(app.id)}
                          >
                            Re-score
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Breakdown, Stage Controls, Status History & Private Notes Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        size="lg"
        title={selected?.candidate?.name || 'Applicant Details'}
        description={
          selected?.profile?.headline ||
          selected?.candidate?.email ||
          'Reviewed structured profile'
        }
        footer={
          <>
            {selected?.canUndo && (
              <Button
                variant="secondary"
                size="sm"
                isLoading={busyAppId === selected?.id}
                onClick={() => undoStatusMutation.mutate(selected.id)}
              >
                Undo → {selected.undoTarget}
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              isLoading={rescoringId === selected?.id}
              onClick={() => selected && rescoreMutation.mutate(selected.id)}
            >
              Re-score now
            </Button>
            <Button size="sm" onClick={() => setSelected(null)}>
              Close
            </Button>
          </>
        }
      >
        {selected && (
          <div className="max-h-[68vh] space-y-6 overflow-y-auto pr-1">
            {/* Stage Management */}
            <div className="space-y-3 rounded-xl border border-glass-border bg-white/[0.03] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Current Stage
                </p>
                <Badge tone={APP_STATUS_TONES[selected.status] || 'neutral'} dot>
                  {selected.status}
                </Badge>
              </div>

              {selectedAllowed.length > 0 ? (
                <>
                  <input
                    type="text"
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    placeholder="Optional stage change note (saved in status history)..."
                    className="w-full rounded-lg border border-glass-border bg-white/5 px-3 py-2 text-xs text-text placeholder:text-muted/80 focus:border-accent focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-2">
                    {selectedAllowed.map((target) => (
                      <Button
                        key={target}
                        size="sm"
                        variant={
                          target === 'Rejected'
                            ? 'danger'
                            : target === 'Offered'
                            ? 'accent'
                            : 'secondary'
                        }
                        isLoading={busyAppId === selected.id}
                        onClick={() =>
                          moveStatusMutation.mutate({
                            applicationId: selected.id,
                            status: target,
                            note: statusNote.trim(),
                          })
                        }
                      >
                        Move to {target}
                      </Button>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-xs text-muted">
                  {selected.status} is a final stage.{' '}
                  {selected.canUndo
                    ? `Use "Undo → ${selected.undoTarget}" below if you moved here by mistake.`
                    : 'No further moves are available.'}
                </p>
              )}
            </div>

            <ScoreBreakdown match={selected.matchSnapshot} />

            {/* Status History Timeline */}
            <div className="space-y-3 border-t border-glass-border pt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Status History ({selected.statusHistory?.length || 0})
              </p>
              <StatusHistoryTimeline history={selected.statusHistory} />
            </div>

            {/* Private Recruiter Notes */}
            <div className="space-y-2 border-t border-glass-border pt-4">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="recruiter-notes"
                  className="text-xs font-semibold uppercase tracking-wider text-muted"
                >
                  Private Recruiter Notes
                </label>
                <Badge tone="neutral" size="sm">
                  Hidden from candidate
                </Badge>
              </div>
              <textarea
                id="recruiter-notes"
                rows={3}
                value={privateNoteDraft}
                onChange={(e) => setPrivateNoteDraft(e.target.value)}
                placeholder="Add interview feedback or reminders (never shown to candidates)..."
                className="w-full rounded-xl border border-glass-border bg-white/5 px-3.5 py-2.5 text-xs leading-relaxed text-text placeholder:text-muted/80 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
              />
              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant="secondary"
                  isLoading={saveNotesMutation.isPending}
                  onClick={() =>
                    saveNotesMutation.mutate({
                      applicationId: selected.id,
                      recruiterNotes: privateNoteDraft,
                    })
                  }
                >
                  Save note
                </Button>
              </div>
            </div>

            {selected.coverNote && (
              <div className="space-y-1 border-t border-glass-border pt-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Candidate Cover Note
                </p>
                <p className="text-sm leading-relaxed text-text">
                  {selected.coverNote}
                </p>
              </div>
            )}

            {selected.profile && (
              <div className="space-y-4 border-t border-glass-border pt-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                    Reviewed Structured Profile
                  </p>
                  <Badge tone="neutral" size="sm">
                    Raw resume text hidden
                  </Badge>
                </div>

                {selected.profile.summary && (
                  <p className="text-xs leading-relaxed text-muted">
                    {selected.profile.summary}
                  </p>
                )}

                {selected.profile.experience?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-text">Experience</p>
                    {selected.profile.experience.map((exp, i) => (
                      <div key={i} className="rounded-xl border border-glass-border bg-white/[0.03] p-3 text-xs">
                        <p className="font-semibold text-text">
                          {exp.title} {exp.company ? `· ${exp.company}` : ''}
                        </p>
                        {exp.duration && <p className="text-muted">{exp.duration}</p>}
                        {exp.description && <p className="mt-1 text-muted">{exp.description}</p>}
                      </div>
                    ))}
                  </div>
                )}

                {selected.profile.projects?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-text">Projects</p>
                    {selected.profile.projects.map((proj, i) => (
                      <div key={i} className="rounded-xl border border-glass-border bg-white/[0.03] p-3 text-xs">
                        <p className="font-semibold text-text">{proj.title}</p>
                        {proj.description && <p className="mt-1 text-muted">{proj.description}</p>}
                        {proj.technologies?.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {proj.technologies.map((t) => (
                              <Badge key={t} tone="primary" size="sm">
                                {t}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {selected.profile.education?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-text">
                      Education <span className="font-normal text-muted">(not used in scoring)</span>
                    </p>
                    {selected.profile.education.map((edu, i) => (
                      <div key={i} className="rounded-xl border border-glass-border bg-white/[0.03] p-3 text-xs">
                        <p className="font-semibold text-text">{edu.degree}</p>
                        <p className="text-muted">
                          {[edu.institution, edu.field, edu.year].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
