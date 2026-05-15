import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { useAuthStore } from '../../store/authStore';
import { ThemeToggle } from './ThemeToggle';
import { Button } from '../ui/Button';

export const Navbar = () => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      toast.success('Logged out successfully');
      navigate('/login');
    } catch {
      toast.error('Logout failed');
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <nav className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto px-5 sm:px-8 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/dashboard" className="flex items-center gap-2" id="nav-logo">
            <div className="w-7 h-7 rounded-md bg-[var(--color-brand-600)] text-white flex items-center justify-center text-xs font-bold">
              L
            </div>
            <span className="text-sm font-semibold text-[var(--text-primary)]">Lynk</span>
          </Link>
          <Link
            to="/dashboard"
            id="nav-dashboard"
            className="hidden sm:inline-flex text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            Dashboard
          </Link>
        </div>

        <button
          type="button"
          className="hidden md:flex items-center justify-between gap-3 px-3 py-1.5 w-80 text-sm border border-[var(--border)] rounded-lg bg-[var(--bg)] text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
          aria-label="Open command bar"
        >
          <span>Search or command</span>
          <kbd className="text-[10px] px-1.5 py-0.5 rounded border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)]">Ctrl K</kbd>
        </button>

        <div className="flex items-center gap-2">
          <ThemeToggle />

          <div className="relative">
            <button
              id="nav-user-menu"
              onClick={() => setMenuOpen((o) => !o)}
              className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg hover:bg-[var(--bg)] transition-colors"
              aria-expanded={menuOpen}
              aria-haspopup="true"
            >
              <div className="w-7 h-7 rounded-full border border-[var(--border)] bg-[var(--bg)] flex items-center justify-center text-[11px] font-semibold text-[var(--text-secondary)] select-none">
                {user?.name?.[0]?.toUpperCase() || 'U'}
              </div>
              <span className="hidden sm:block text-sm font-medium text-[var(--text-primary)] max-w-24 truncate">
                {user?.name || 'User'}
              </span>
              <svg className={`w-4 h-4 text-[var(--text-muted)] transition-transform ${menuOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {menuOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                <div className="absolute right-0 top-full mt-2 w-52 bg-[var(--card)] border border-[var(--border)] rounded-lg shadow-xl z-20 py-1 animate-fade-in-up overflow-hidden">
                  <div className="px-4 py-3 border-b border-[var(--border)]">
                    <p className="text-sm font-medium text-[var(--text-primary)] truncate">{user?.name}</p>
                    <p className="text-xs text-[var(--text-muted)] truncate">{user?.email}</p>
                  </div>
                  <button
                    id="nav-logout-btn"
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    className="w-full text-left px-4 py-2 text-sm text-red-500 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                  >
                    {isLoggingOut ? 'Logging out…' : 'Log out'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};
