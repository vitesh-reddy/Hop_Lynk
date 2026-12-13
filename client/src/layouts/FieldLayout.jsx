import { Logo } from '../components/shared/Logo';
import { ThemeToggle } from '../components/shared/ThemeToggle';

/**
 * A page set wholly on the colour field, for visitors who followed a short
 * link: the link's code set large with a hop stopped in front of it, and the
 * page's message beside it. `waiting` makes the stopped pill breathe.
 */
export const FieldLayout = ({ code, waiting = false, children }) => (
  <div className="flex min-h-screen flex-col bg-field text-on-field [--focus:var(--on-field)]">
    <header className="mx-auto flex h-20 w-full max-w-7xl items-center justify-between px-5 sm:px-8">
      <Logo className="text-on-field" />
      <ThemeToggle tone="field" />
    </header>

    <main className="mx-auto grid w-full max-w-7xl flex-1 content-center gap-12 px-5 pb-20 pt-6 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:items-center lg:gap-16">
      <div className="flex min-w-0 items-center" aria-hidden="true">
        <svg className="h-20 w-24 shrink-0 text-on-field sm:h-32 sm:w-64" viewBox="0 0 180 120" preserveAspectRatio="none">
          <defs>
            <linearGradient id="arriving-hop" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="currentColor" stopOpacity="0" />
              <stop offset="1" stopColor="currentColor" stopOpacity="0.35" />
            </linearGradient>
          </defs>
          {/* One ribbon of clicks, fading in from nowhere and stopping at the code */}
          <path d="M0 8C90 8 90 48 168 48L168 72C90 72 90 112 0 112Z" fill="url(#arriving-hop)" />
          <rect x="146" y="54" width="22" height="12" rx="6" className={`fill-signal ${waiting ? 'motion-safe:animate-breathe' : ''}`} />
        </svg>
        <span className="min-w-0 truncate rounded-sheet bg-on-field px-5 py-4 font-mono text-[clamp(2rem,7vw,5.5rem)] font-bold leading-none tracking-tight text-field font-stretch-condensed motion-safe:animate-rise sm:px-7 sm:py-6">
          {code}
        </span>
      </div>
      <div className="motion-safe:animate-rise-soon">{children}</div>
    </main>
  </div>
);
