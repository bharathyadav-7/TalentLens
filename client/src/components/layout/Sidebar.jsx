import { AnimatePresence, motion } from 'framer-motion';
import { NavLink } from 'react-router-dom';
import { Badge } from '../ui/Badge';

const ICON_PATHS = {
  home: 'M3 10.5L12 3l9 7.5V20a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1v-9.5z',
  user: 'M12 12a4 4 0 100-8 4 4 0 000 8zm-7 9a7 7 0 0114 0',
  briefcase: 'M9 6V5a2 2 0 012-2h2a2 2 0 012 2v1m-11 4h16a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2v-6a2 2 0 012-2z',
  plus: 'M12 5v14m-7-7h14',
  chart: 'M4 20h16M7 16V9m5 7V5m5 11v-4',
};

function NavIcon({ name }) {
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      aria-hidden="true"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d={ICON_PATHS[name] || ICON_PATHS.home} />
    </svg>
  );
}

const CANDIDATE_LINKS = [
  { to: '/candidate/dashboard', label: 'Dashboard', icon: 'home', ready: true },
  { to: '/candidate/profile', label: 'Profile & Resume', icon: 'user', ready: true },
  { to: '/jobs', label: 'Browse Jobs', icon: 'briefcase', ready: true },
];

const RECRUITER_LINKS = [
  { to: '/recruiter/dashboard', label: 'Dashboard', icon: 'home', ready: true },
  { to: '/recruiter/jobs/new', label: 'Post a Job', icon: 'plus', ready: true },
  { to: '/jobs', label: 'Browse Jobs', icon: 'briefcase', ready: true },
  { to: '/recruiter/analytics', label: 'Analytics', icon: 'chart', ready: true },
];

function SidebarContent({ role, onNavigate }) {
  const items = role === 'recruiter' ? RECRUITER_LINKS : CANDIDATE_LINKS;

  return (
    <div className="flex h-full flex-col justify-between gap-6 p-4">
      <div className="space-y-4">
        <div className="flex items-center justify-between px-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-muted">
            {role} workspace
          </span>
        </div>

        <nav className="space-y-1" aria-label="Sidebar navigation">
          {items.map((item) =>
            item.ready ? (
              <NavLink
                key={item.label}
                to={item.to}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-subtle ${
                    isActive
                      ? 'border border-indigo-400/30 bg-primary/20 text-white'
                      : 'border border-transparent text-muted hover:bg-white/5 hover:text-text'
                  }`
                }
              >
                <span className="flex items-center gap-2.5">
                  <NavIcon name={item.icon} />
                  <span>{item.label}</span>
                </span>
              </NavLink>
            ) : (
              <div
                key={item.label}
                className="flex cursor-not-allowed items-center justify-between gap-2 rounded-xl border border-transparent px-3 py-2.5 text-sm text-muted/65"
                title="Arriving in upcoming phase"
              >
                <span className="flex items-center gap-2.5">
                  <NavIcon name={item.icon} />
                  <span>{item.label}</span>
                </span>
                <Badge tone="neutral" size="sm">
                  Soon
                </Badge>
              </div>
            )
          )}
        </nav>
      </div>

      <div className="rounded-xl border border-glass-border bg-white/[0.03] p-3.5 text-xs leading-relaxed text-muted">
        <p className="font-semibold text-text">Fair-by-design scoring</p>
        <p className="mt-1">
          Scores assist recruiters and never auto-reject anyone. Personal info
          is excluded from embeddings.
        </p>
      </div>
    </div>
  );
}

export function Sidebar({ role, mobileOpen, onClose }) {
  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="glass-surface-subtle sticky top-[76px]">
          <SidebarContent role={role} />
        </div>
      </aside>

      {/* Mobile slide-over drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={onClose}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: -280 }}
              animate={{ x: 0 }}
              exit={{ x: -280 }}
              transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
              className="relative h-full w-64 border-r border-glass-border bg-bg-elevated/95 backdrop-blur-xl"
            >
              <SidebarContent role={role} onNavigate={onClose} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
