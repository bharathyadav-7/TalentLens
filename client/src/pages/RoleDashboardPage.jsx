import { useState } from 'react';
import { authApi } from '../api/auth.api';
import { useAuth } from '../context/AuthContext';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { GlassCard } from '../components/ui/GlassCard';

export function RoleDashboardPage({ expectedRole }) {
  const { user } = useAuth();
  const [checkResult, setCheckResult] = useState(null);
  const [checking, setChecking] = useState(false);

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
    } catch (err) {
      setCheckResult({
        label,
        ok: false,
        status: err.status,
        message: err.message,
      });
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
        <Badge tone={expectedRole === 'recruiter' ? 'secondary' : 'accent'}>
          Phase 1 — Auth & RBAC active
        </Badge>
      </div>

      <GlassCard className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-text">
            Verify Role & Ownership Protection
          </h2>
          <p className="text-sm text-muted">
            Use these buttons to verify live server-side RBAC checks on your
            current JWT access token.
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
            Test own role route (expect 200)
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
            Test {otherRole} route (expect 403)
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
            Test ownership route (expect 200)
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
      </GlassCard>
    </div>
  );
}
