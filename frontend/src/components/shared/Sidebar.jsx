import { useState } from 'react';
import { NavLink } from 'react-router-dom';

const navItems = [
  { to: '/dashboard', label: 'Links' },
  { to: '/profile', label: 'Profile' },
];

export const Sidebar = () => {
  const [collapsed, setCollapsed] = useState(false);

  return (
    <aside
      className={`hidden lg:flex lg:flex-col border-r border-[var(--border)] bg-[var(--surface)] transition-all duration-200 ${
        collapsed ? 'lg:w-16' : 'lg:w-60'
      }`}
    >
      <div className="h-14 px-3 flex items-center justify-between border-b border-[var(--border)]">
        {!collapsed && (
          <p className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Workspace</p>
        )}
        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          className="w-7 h-7 rounded-md border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? '>' : '<'}
        </button>
      </div>

      <div className={`px-3 py-4 ${collapsed ? 'px-2' : ''}`}>
        {!collapsed && (
          <p className="px-2 text-[11px] uppercase tracking-wider text-[var(--text-muted)]">Navigation</p>
        )}
        <nav className={`mt-3 space-y-1 ${collapsed ? 'mt-2' : ''}`}>
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center justify-between px-2.5 py-2 text-sm rounded-lg border transition-colors ${
                  isActive
                    ? 'bg-[var(--bg)] border-[var(--border)] text-[var(--text-primary)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg)]'
                }`
              }
              title={item.label}
            >
              {collapsed ? item.label.slice(0, 1) : item.label}
              {!collapsed && <span className="text-[10px] text-[var(--text-muted)]">/</span>}
            </NavLink>
          ))}
        </nav>
      </div>

      {!collapsed && (
        <div className="mt-auto px-4 py-4 border-t border-[var(--border)]">
          <div className="rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--text-muted)]">
            Keep links tidy. Ship fast.
          </div>
        </div>
      )}
    </aside>
  );
};
