import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { useAuthStore } from '../../store/authStore';
import { ThemeToggle } from './ThemeToggle';
import { Logo } from './Logo';

const navItems = [
  // A link's analytics page is part of Links
  { to: '/dashboard', label: 'Links', alsoUnder: '/analytics/' },
  { to: '/profile', label: 'Profile' },
];

/**
 * The app's top bar. It sits on the page's colour field, so it uses the field's colours.
 */
export const Navbar = () => {
  const { user, logout } = useAuthStore();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleKeyDown = (event) => { if (event.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
      toast.success('Logged out');
      navigate('/login');
    } catch {
      toast.error('Logout failed');
    } finally {
      setIsLoggingOut(false);
    }
  };

  return (
    <nav className="relative z-40 mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 sm:px-8" aria-label="Main">
      <div className="flex min-w-0 items-center gap-1 sm:gap-6">
        <Logo to="/dashboard" id="nav-logo" className="text-on-field" />
        <ul className="flex items-center gap-1">
          {navItems.map((item) => {
            const current = pathname === item.to || Boolean(item.alsoUnder && pathname.startsWith(item.alsoUnder));
            return (
              <li key={item.to}>
                <Link
                  to={item.to}
                  aria-current={current ? 'page' : undefined}
                  className={`inline-flex h-9 items-center rounded-full px-3 text-sm font-semibold transition-colors sm:px-3.5 ${
                    current ? 'bg-on-field text-field' : 'text-on-field hover:bg-field-deep'
                  }`}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex items-center gap-1">
        <ThemeToggle tone="field" />

        <div className="relative">
          <button
            id="nav-user-menu"
            onClick={() => setMenuOpen((o) => !o)}
            className="flex h-10 items-center gap-2 rounded-full pl-1 pr-1 sm:pr-3 text-on-field transition-colors hover:bg-field-deep"
            aria-expanded={menuOpen}
            aria-haspopup="true"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-on-field text-sm font-extrabold text-field select-none">
              {user?.name?.[0]?.toUpperCase() || 'U'}
            </span>
            <span className="hidden sm:block max-w-32 truncate text-sm font-semibold">{user?.name || 'User'}</span>
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 top-full z-20 mt-2 w-64 rounded-sheet bg-surface p-2 text-ink shadow-float motion-safe:animate-drop [--focus:var(--ink)]">
                <div className="px-4 pb-3 pt-3">
                  <p className="truncate text-base font-bold">{user?.name}</p>
                  <p className="truncate text-sm text-faint">{user?.email}</p>
                </div>
                <button
                  id="nav-logout-btn"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="w-full rounded-control px-4 py-2.5 text-left text-sm font-semibold transition-colors hover:bg-raised disabled:opacity-50"
                >
                  {isLoggingOut ? 'Logging out…' : 'Log out'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </nav>
  );
};
