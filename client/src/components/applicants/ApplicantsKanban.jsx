import { useState } from 'react';
import {
  ALL_STAGES,
  APP_STATUS_TONES,
  TERMINAL_STAGES,
  getAllowedTargets,
} from '../../utils/stages';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { ScoreRing } from '../ui/ScoreRing';

export function ApplicantsKanban({
  applicants = [],
  onMoveStatus,
  onUndoStatus,
  onInspect,
  busyAppId = null,
}) {
  const [draggedApp, setDraggedApp] = useState(null);
  const [dragOverStage, setDragOverStage] = useState(null);

  const grouped = ALL_STAGES.reduce((acc, stage) => {
    acc[stage] = applicants.filter((a) => a.status === stage);
    return acc;
  }, {});

  const canDropOn = (stage) => {
    if (!draggedApp || draggedApp.status === stage) return false;
    return getAllowedTargets(draggedApp).includes(stage);
  };

  const handleDrop = (e, stage) => {
    e.preventDefault();
    const valid = canDropOn(stage);
    const app = draggedApp;
    setDraggedApp(null);
    setDragOverStage(null);
    if (valid && app) {
      onMoveStatus(app.id, stage);
    }
  };

  return (
    <div className="overflow-x-auto pb-2">
      <div className="grid min-w-[1060px] grid-cols-5 gap-4">
        {ALL_STAGES.map((stage) => {
          const cards = grouped[stage] || [];
          const isTerminal = TERMINAL_STAGES.includes(stage);
          const isValidDrop = canDropOn(stage);
          const isHovered = dragOverStage === stage;

          return (
            <section
              key={stage}
              aria-label={`${stage} column`}
              onDragOver={(e) => {
                if (isValidDrop) {
                  e.preventDefault();
                  setDragOverStage(stage);
                }
              }}
              onDragLeave={() => {
                if (dragOverStage === stage) setDragOverStage(null);
              }}
              onDrop={(e) => handleDrop(e, stage)}
              className={`flex min-h-[420px] flex-col rounded-2xl border p-3 transition-all duration-subtle ${
                isHovered && isValidDrop
                  ? 'border-accent bg-accent/10'
                  : draggedApp && isValidDrop
                  ? 'border-dashed border-primary/60 bg-primary/[0.06]'
                  : 'border-glass-border bg-white/[0.03]'
              }`}
            >
              <header className="mb-3 flex items-center justify-between gap-2 px-1">
                <Badge tone={APP_STATUS_TONES[stage] || 'neutral'} dot>
                  {stage}
                </Badge>
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs font-semibold tabular-nums text-text">
                  {cards.length}
                </span>
              </header>

              {isTerminal && cards.length === 0 && (
                <p className="mb-2 px-1 text-[11px] text-muted/80">
                  Final stage (only Undo allowed after moving here)
                </p>
              )}

              <div className="flex flex-1 flex-col gap-3">
                {cards.length === 0 ? (
                  <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-glass-border/70 px-3 py-8 text-center text-xs text-muted">
                    {draggedApp && isValidDrop ? `Drop to move to ${stage}` : 'No applicants'}
                  </div>
                ) : (
                  cards.map((app) => {
                    const allowed = getAllowedTargets(app);
                    const isBusy = busyAppId === app.id;
                    const draggable = allowed.length > 0 && !isBusy;

                    return (
                      <article
                        key={app.id}
                        draggable={draggable}
                        onDragStart={() => setDraggedApp(app)}
                        onDragEnd={() => {
                          setDraggedApp(null);
                          setDragOverStage(null);
                        }}
                        className={`space-y-3 rounded-xl border border-glass-border bg-bg-elevated/85 p-3.5 shadow-glass-sm transition-all duration-subtle ${
                          draggable
                            ? 'cursor-grab active:cursor-grabbing hover:border-glass-border-strong'
                            : 'opacity-95'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="truncate text-sm font-semibold text-text">
                              {app.candidate?.name || 'Candidate'}
                            </h3>
                            <p className="truncate text-[11px] text-muted">
                              {app.profile?.headline || app.candidate?.email}
                            </p>
                          </div>
                          <ScoreRing score={app.matchSnapshot?.totalScore ?? 0} size="sm" />
                        </div>

                        <div className="flex flex-wrap gap-1">
                          {(app.matchSnapshot?.matchedSkills || []).slice(0, 2).map((s) => (
                            <Badge key={s} tone="success" size="sm">
                              {s}
                            </Badge>
                          ))}
                          {(app.matchSnapshot?.missingSkills || []).slice(0, 2).map((s) => (
                            <Badge key={s} tone="warning" size="sm">
                              − {s}
                            </Badge>
                          ))}
                        </div>

                        {/* Stage move control (accessible keyboard alternative to drag-and-drop) */}
                        <div className="space-y-2 border-t border-glass-border pt-2.5">
                          {allowed.length > 0 ? (
                            <select
                              aria-label={`Move ${app.candidate?.name || 'applicant'} to stage`}
                              value=""
                              disabled={isBusy}
                              onChange={(e) => {
                                if (e.target.value) {
                                  onMoveStatus(app.id, e.target.value);
                                }
                              }}
                              className="w-full rounded-lg border border-glass-border bg-white/5 px-2.5 py-1.5 text-xs text-text focus:border-accent focus:outline-none disabled:opacity-60"
                            >
                              <option value="" className="bg-bg-elevated">
                                Move to stage…
                              </option>
                              {allowed.map((target) => (
                                <option key={target} value={target} className="bg-bg-elevated">
                                  → {target}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <p className="text-[11px] text-muted">
                              Final stage reached
                            </p>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => onInspect(app)}
                            >
                              Details
                            </Button>

                            {app.canUndo && (
                              <Button
                                variant="secondary"
                                size="sm"
                                isLoading={isBusy}
                                onClick={() => onUndoStatus(app.id)}
                                title={`Revert back to ${app.undoTarget}`}
                              >
                                Undo
                              </Button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
