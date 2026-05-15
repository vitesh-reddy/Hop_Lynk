import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { ThemeToggle } from '../components/shared/ThemeToggle';

const bento = [
  {
    title: 'Instant redirects',
    description: 'Sub-millisecond resolution with indexed lookups and CDN-friendly cache headers.',
    span: 'col-span-6 md:col-span-3',
  },
  {
    title: 'Privacy-first analytics',
    description: 'See device, OS, and country without storing IPs or personal data.',
    span: 'col-span-6 md:col-span-3',
  },
  {
    title: 'Custom aliases',
    description: 'Create memorable short links with guardrails and validation.',
    span: 'col-span-6 md:col-span-2',
  },
  {
    title: 'Expiry controls',
    description: 'Sunset links automatically with precise expiration rules.',
    span: 'col-span-6 md:col-span-2',
  },
  {
    title: 'QR exports',
    description: 'Generate downloadable QR codes with one click.',
    span: 'col-span-6 md:col-span-2',
  },
];

export const LandingPage = () => {
  const { isAuthenticated } = useAuthStore();

  return (
    <div className="min-h-screen bg-[var(--bg)] surface-grid">
      <header className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-lg bg-[var(--color-brand-600)] text-white flex items-center justify-center text-xs font-bold">
            L
          </div>
          <span className="font-semibold text-lg text-[var(--text-primary)]">Lynk</span>
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          {isAuthenticated ? (
            <Link
              to="/dashboard"
              className="px-4 py-2 text-sm font-semibold rounded-lg btn-gradient text-white"
              id="landing-dashboard-btn"
            >
              Dashboard
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="px-3 py-2 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                id="landing-login-btn"
              >
                Sign in
              </Link>
              <Link
                to="/signup"
                className="px-4 py-2 text-sm font-semibold rounded-lg btn-gradient text-white"
                id="landing-signup-btn"
              >
                Start free
              </Link>
            </>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 pb-20">
        <section className="grid lg:grid-cols-2 gap-10 items-center pt-10 pb-14">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-[var(--text-muted)]">Productive links</p>
            <h1 className="text-4xl sm:text-5xl font-semibold leading-tight mt-4 text-[var(--text-primary)]">
              A URL workspace that stays sharp as you scale.
            </h1>
            <p className="text-base sm:text-lg text-[var(--text-secondary)] mt-4 max-w-lg">
              Shorten, tag, and measure links with a clean dashboard that feels like part of your product stack.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                to="/signup"
                id="hero-cta-signup"
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-lg btn-gradient text-white"
              >
                Create account
              </Link>
              <Link
                to="/login"
                id="hero-cta-login"
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-lg border border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--surface)] transition-colors"
              >
                View dashboard
              </Link>
            </div>
            <div className="mt-6 flex items-center gap-4 text-xs text-[var(--text-muted)]">
              <span className="px-2 py-1 rounded border border-[var(--border)] bg-[var(--surface)]">No credit card</span>
              <span className="px-2 py-1 rounded border border-[var(--border)] bg-[var(--surface)]">2 min setup</span>
            </div>
          </div>

          <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-5 shadow-xl">
            <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
              <span>Overview</span>
              <span>Last 7 days</span>
            </div>
            <div className="mt-4 rounded-lg border border-[var(--border)] bg-[var(--bg)] p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-[var(--text-muted)]">Active links</p>
                  <p className="text-2xl font-semibold text-[var(--text-primary)]">124</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-[var(--text-muted)]">Clicks</p>
                  <p className="text-2xl font-semibold text-[var(--text-primary)]">14.2k</p>
                </div>
              </div>
              <div className="mt-4 h-20 rounded-md border border-[var(--border)] bg-[var(--surface)]" />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
                <p className="text-xs text-[var(--text-muted)]">Top referrer</p>
                <p className="text-sm font-medium text-[var(--text-primary)]">/product-hunt</p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
                <p className="text-xs text-[var(--text-muted)]">Top country</p>
                <p className="text-sm font-medium text-[var(--text-primary)]">United States</p>
              </div>
            </div>
          </div>
        </section>

        <section className="pb-14">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">Product preview</h2>
            <span className="text-xs text-[var(--text-muted)]">Clean, focused analytics</span>
          </div>
          <div className="grid lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 bg-[var(--card)] border border-[var(--border)] rounded-xl p-5">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Clicks over time</span>
                <span>30 days</span>
              </div>
              <div className="mt-4 h-40 rounded-lg border border-[var(--border)] bg-[var(--bg)]" />
            </div>
            <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-5">
              <p className="text-xs text-[var(--text-muted)]">Recent links</p>
              <div className="mt-4 space-y-3">
                {['/launch', '/docs', '/newsletter'].map((item) => (
                  <div key={item} className="flex items-center justify-between text-sm">
                    <span className="text-[var(--text-secondary)]">{item}</span>
                    <span className="text-[var(--text-muted)]">+12%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="pb-16">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">Built for real teams</h2>
            <span className="text-xs text-[var(--text-muted)]">Product-grade UI, not marketing fluff</span>
          </div>
          <div className="grid grid-cols-6 gap-4">
            {bento.map((item) => (
              <div
                key={item.title}
                className={`${item.span} bg-[var(--card)] border border-[var(--border)] rounded-xl p-5 hover:border-[var(--color-brand-500)]/40 transition-colors`}
              >
                <p className="text-sm font-semibold text-[var(--text-primary)]">{item.title}</p>
                <p className="text-xs text-[var(--text-muted)] mt-2">{item.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-lg font-semibold text-[var(--text-primary)]">Ready to tidy your links?</h3>
            <p className="text-sm text-[var(--text-muted)] mt-1">Spin up your workspace in minutes.</p>
          </div>
          <Link
            to="/signup"
            className="px-4 py-2 text-sm font-semibold rounded-lg btn-gradient text-white"
          >
            Get started
          </Link>
        </section>
      </main>

      <footer className="text-center pb-8 text-xs text-[var(--text-muted)]">
        © {new Date().getFullYear()} Lynk. Built for focused teams.
      </footer>
    </div>
  );
};
