import { useState } from 'react';
import { authApi } from '../api/auth.api';
import {
  Badge,
  Button,
  Card,
  Modal,
  ScoreRing,
  Skeleton,
} from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function RoleDashboardPage({ expectedRole }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [checkResult, setCheckResult] = useState(null);
  const [checking, setChecking] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [showSkeleton, setShowSkeleton] = useState(false);

  const otherRole = expectedRole === 'candidate' ? 'recruiter' : 'candidate';

  const runCheck = async (label, fn) => {
    setChecking(true);
    try {
      const data = await fn();
      setCheckResult({
        label,
        ok: true,
        status: 200,
        message: data.message,
      });
      toast({ type: 'success', title: 'HTTP 200', message: data.message });
    } catch (err) {
      setCheckResult({
        label,
        ok: false,
        status: err.status,
        message: err.message,
      });
      toast({ type: 'warning', title: `HTTP ${err.status}`, message: err.message });
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold capitalize text-text">
            {expectedRole} Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted">
            Signed in as <span className="text-text">{user.name}</span> (
            {user.email})
          </p>
        </div>
        <Badge tone={expectedRole === 'recruiter' ? 'secondary' : 'accent'} dot>
          Phase 2 — Design System Ready
        </Badge>
      </div>

      {/* Phase 1 RBAC checks */}
      <Card className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-text">
            Verify Role & Ownership Protection
          </h2>
          <p className="text-sm text-muted">
            Live server-side RBAC checks on your current JWT access token.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Button
            isLoading={checking}
            onClick={() =>
              runCheck(`GET /api/protected/${expectedRole}`, () =>
                authApi.checkRole(expectedRole)
              )
            }
          >
            Test own role route (200)
          </Button>
          <Button
            variant="secondary"
            isLoading={checking}
            onClick={() =>
              runCheck(`GET /api/protected/${otherRole}`, () =>
                authApi.checkRole(otherRole)
              )
            }
          >
            Test {otherRole} route (403)
          </Button>
          <Button
            variant="ghost"
            isLoading={checking}
            onClick={() =>
              runCheck(`GET /api/protected/users/${user.id}`, () =>
                authApi.checkOwnership(user.id)
              )
            }
          >
            Test ownership route (200)
          </Button>
        </div>

        {checkResult && (
          <div
            className={`rounded-xl border px-4 py-3 text-sm ${
              checkResult.ok
                ? 'border-success/40 bg-success/10 text-emerald-100'
                : 'border-warning/40 bg-warning/10 text-amber-100'
            }`}
          >
            <p className="font-medium">
              {checkResult.label} → HTTP {checkResult.status}
            </p>
            <p className="mt-0.5 text-xs opacity-90">{checkResult.message}</p>
          </div>
        )}
      </Card>

      {/* Phase 2 Glass UI Component Showcase */}
      <Card variant="subtle" className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-text">
              Design System Preview
            </h2>
            <p className="text-sm text-muted">
              Quick check for ScoreRing, Badges, Modal, Skeleton, and Toast.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setModalOpen(true)}>
              Open Modal
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShowSkeleton((prev) => !prev)}
            >
              {showSkeleton ? 'Hide Skeleton' : 'Show Skeleton'}
            </Button>
            <Button
              size="sm"
              variant="accent"
              onClick={() =>
                toast({
                  type: 'info',
                  title: 'Toast working',
                  message: 'Auto-dismisses in 4s or click X to close.',
                })
              }
            >
              Trigger Toast
            </Button>
          </div>
        </div>

        {showSkeleton ? (
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton variant="card" />
            <Skeleton variant="card" />
            <Skeleton variant="card" />
          </div>
        ) : (
          <div className="grid items-center gap-6 sm:grid-cols-3">
            <div className="flex justify-center">
              <ScoreRing score={86} size="md" label="Strong" />
            </div>
            <div className="flex justify-center">
              <ScoreRing score={64} size="md" label="Moderate" />
            </div>
            <div className="flex justify-center">
              <ScoreRing score={38} size="md" label="Low" />
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2 border-t border-glass-border pt-4">
          <Badge tone="primary" dot>Applied</Badge>
          <Badge tone="accent" dot>Shortlisted</Badge>
          <Badge tone="secondary" dot>Interview</Badge>
          <Badge tone="success" dot>Offered</Badge>
          <Badge tone="danger" dot>Rejected</Badge>
          <Badge tone="warning" dot>Needs review</Badge>
        </div>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Reusable Glass Modal"
        description="Press Escape, click outside, or use the buttons below to close."
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                setModalOpen(false);
                toast({
                  type: 'success',
                  title: 'Confirmed',
                  message: 'Modal action completed cleanly.',
                });
              }}
            >
              Confirm
            </Button>
          </>
        }
      >
        <p className="text-muted">
          This modal locks body scroll, respects <code className="text-accent">prefers-reduced-motion</code>,
          and will be reused for delete-account confirmation, applicant details, and job actions.
        </p>
      </Modal>
    </div>
  );
}
