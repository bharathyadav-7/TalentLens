import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { Navbar } from './Navbar';
import { Sidebar } from './Sidebar';

const FULL_WIDTH_PATHS = new Set(['/', '/login', '/register', '/forgot-password']);

export function AppShell({ children }) {
  const { user } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const showSidebar = Boolean(user) && !FULL_WIDTH_PATHS.has(location.pathname);

  return (
    <div className="relative min-h-screen bg-bg text-text">
      <div className="ambient-bg" aria-hidden="true">
        <div className="ambient-blob blob-primary" />
        <div className="ambient-blob blob-secondary" />
        <div className="ambient-blob blob-accent" />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col">
        <Navbar
          showSidebarToggle={showSidebar}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
        />

        <div className="mx-auto flex w-full max-w-7xl flex-1 gap-6 px-4 py-8 sm:px-6">
          {showSidebar && (
            <Sidebar
              role={user.role}
              mobileOpen={sidebarOpen}
              onClose={() => setSidebarOpen(false)}
            />
          )}

          <main className="min-w-0 flex-1">{children}</main>
        </div>
      </div>
    </div>
  );
}
