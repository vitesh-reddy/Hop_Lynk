import { Logo } from '../components/shared/Logo';
import { ThemeToggle } from '../components/shared/ThemeToggle';
import { HeroHops } from '../components/analytics/HeroHops';

/**
 * Sign in and sign up: the page's title set large on the colour field, and the
 * form beside it on a phone-sized column.
 */
export const AuthLayout = ({ title, subtitle, children, footer }) => {
  return (
    <div className="min-h-screen bg-page lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <section className="flex flex-col bg-field text-on-field [--focus:var(--on-field)] lg:min-h-screen">
        <header className="flex h-20 items-center justify-between px-5 sm:px-8">
          <Logo id="auth-logo" className="text-on-field" />
          <ThemeToggle tone="field" />
        </header>
        <div className="hidden px-8 pt-4 lg:block">
          <HeroHops vertical still />
        </div>
        <div className="flex flex-1 flex-col justify-end px-5 pb-10 pt-6 sm:px-8 lg:pb-16">
          <h1 className="text-display font-extrabold tracking-[-0.035em] font-stretch-condensed motion-safe:animate-rise">{title}</h1>
          {subtitle && (
            <p className="mt-6 max-w-md text-lg text-on-field-quiet motion-safe:animate-rise-soon">
              {subtitle}
            </p>
          )}
        </div>
      </section>

      <main className="flex items-center justify-center px-5 py-12 sm:px-8 lg:py-16">
        <div className="w-full max-w-md">
          {children}
          {footer}
        </div>
      </main>
    </div>
  );
};
