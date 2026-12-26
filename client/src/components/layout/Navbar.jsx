import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'TL';
}

export function Navbar({ showSidebarToggle = false, onToggleSidebar }) {
  const { user, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const isLanding = location.pathname === '/';

  const handleLogout = async () => {
    await logout();
    toast({
      type: 'info',
      title: 'Signed out',
      message: 'Your refresh session has been revoked.',
    });
    navigate('/login');
  };

  const dashboardPath =
    user?.role === 'recruiter' ? '/recruiter/dashboard' : '/candidate/dashboard';

  return (
    <header className="sticky top-0 z-30 border-b border-glass-border bg-bg/75 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          {showSidebarToggle && (
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label="Toggle navigation sidebar"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-glass-border bg-white/5 text-text transition-colors duration-subtle hover:bg-white/10 lg:hidden"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          )}

          <Link to="/" className="flex items-center gap-2.5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-primary via-secondary to-accent text-sm font-bold text-white shadow-lg shadow-indigo-500/25"
              aria-hidden="true"
            >
              T
            </span>
            <span className="text-base font-semibold tracking-tight text-text">
              TalentLens
            </span>
          </Link>
        </div>

        {isLanding && (
          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary">
            <Link
              to="/jobs"
              className="text-sm text-muted transition-colors duration-subtle hover:text-text"
            >
              Browse Jobs
            </Link>
            <a
              href="#how-it-works"
              className="text-sm text-muted transition-colors duration-subtle hover:text-text"
            >
              How it works
            </a>
            <a
              href="#fairness"
              className="text-sm text-muted transition-colors duration-subtle hover:text-text"
            >
              Fairness
            </a>
            <a
              href="#roles"
              className="text-sm text-muted transition-colors duration-subtle hover:text-text"
            >
              For Teams
            </a>
          </nav>
        )}

        <div className="flex items-center gap-2.5 sm:gap-3">
          {user ? (
            <>
              <Badge
                tone={user.role === 'recruiter' ? 'secondary' : 'accent'}
                dot
                className="hidden sm:inline-flex"
              >
                {user.role}
              </Badge>

              {isLanding && (
                <Link to={dashboardPath}>
                  <Button variant="secondary" size="sm">
                    Dashboard
                  </Button>
                </Link>
              )}

              <div
                className="hidden h-8 w-8 items-center justify-center rounded-full border border-glass-border-strong bg-white/10 text-xs font-semibold text-text sm:flex"
                title={user.name}
                aria-hidden="true"
              >
                {getInitials(user.name)}
              </div>

              <Button variant="ghost" size="sm" onClick={handleLogout}>
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-muted transition-colors duration-subtle hover:text-text"
              >
                Sign in
              </Link>
              <Link to="/register">
                <Button size="sm">Get started</Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
