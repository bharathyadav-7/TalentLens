import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-20 border-b border-glass-border bg-bg/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent text-sm font-bold text-white shadow-lg shadow-indigo-500/25"
            aria-hidden="true"
          >
            T
          </span>
          <span className="text-base font-semibold tracking-tight text-text">
            TalentLens
          </span>
        </Link>

        <nav className="flex items-center gap-3">
          {user ? (
            <>
              <Badge tone={user.role === 'recruiter' ? 'secondary' : 'accent'}>
                {user.role}
              </Badge>
              <Link
                to={
                  user.role === 'recruiter'
                    ? '/recruiter/dashboard'
                    : '/candidate/dashboard'
                }
                className="text-sm text-muted transition-colors duration-subtle hover:text-text"
              >
                Dashboard
              </Link>
              <Button variant="ghost" onClick={handleLogout}>
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="text-sm text-muted transition-colors duration-subtle hover:text-text"
              >
                Sign in
              </Link>
              <Link to="/register">
                <Button>Get started</Button>
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
