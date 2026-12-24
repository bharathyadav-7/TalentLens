import { Navbar } from './Navbar';

export function AppShell({ children }) {
  return (
    <div className="relative min-h-screen bg-bg text-text">
      <div className="ambient-bg" aria-hidden="true">
        <div className="ambient-blob blob-primary" />
        <div className="ambient-blob blob-secondary" />
        <div className="ambient-blob blob-accent" />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col">
        <Navbar />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}
