import { Link } from 'react-router-dom';

export const AuthLayout = ({ title, subtitle, children }) => {
  return (
    <div className="min-h-screen bg-[var(--bg)] surface-grid flex flex-col items-center justify-center p-6">
      <Link to="/" className="flex items-center gap-2 mb-8" id="auth-logo">
        <div className="w-9 h-9 rounded-lg bg-[var(--color-brand-600)] text-white flex items-center justify-center text-xs font-bold">
          L
        </div>
        <span className="font-semibold text-xl text-[var(--text-primary)]">Lynk</span>
      </Link>

      <div className="w-full max-w-md bg-[var(--card)] border border-[var(--border)] rounded-xl p-7 shadow-xl animate-fade-in-up">
        <div className="mb-6 text-center">
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-[var(--text-muted)]">{subtitle}</p>}
        </div>
        {children}
      </div>

      <p className="mt-8 text-xs text-[var(--text-muted)]">
        © {new Date().getFullYear()} Lynk. All rights reserved.
      </p>
    </div>
  );
};
