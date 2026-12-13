import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { ThemeToggle } from '../components/shared/ThemeToggle';
import { Logo } from '../components/shared/Logo';
import { DemoLoginButton } from '../components/auth/DemoLoginButton';
import { HeroHops } from '../components/analytics/HeroHops';
import { HopFlow } from '../components/analytics/HopFlow';
import { PulseStrip } from '../components/analytics/PulseStrip';
import { LinkRow, ROW_GRID } from '../components/urls/LinkRow';
import { SettlingNumber } from '../components/ui/SettlingNumber';
import { buttonClass } from '../components/ui/Button';
import api from '../services/api';
import { countryName } from '../utils/formatters';

const PERFORMANCE_DOC = 'https://github.com/vitesh-reddy/Hop_Lynk/blob/main/docs/PERFORMANCE.md';

// Made-up data for the annotated example, labelled as an example on the page
const exampleLink = {
  _id: 'example',
  shortCode: 'winter-sale',
  originalUrl: 'https://shop.example.com/winter-sale',
  isActive: true,
  isProtected: true,
  maxClicks: 5000,
  expiresAt: null,
  totalClicks: 980,
  clicksLast14Days: [22, 20, 16, 18, 21, 25, 19, 28, 26, 32, 40, 41, 61, 45],
};
const exampleSources = [
  { name: 'Direct', value: 260 },
  { name: 'Instagram', value: 162 },
  { name: 'X', value: 120 },
  { name: 'LinkedIn', value: 119 },
  { name: 'Google', value: 98 },
  { name: 'WhatsApp', value: 91 },
  { name: 'Hacker News', value: 66 },
  { name: 'Reddit', value: 64 },
];
const exampleCountries = [
  { name: 'US', value: 276 },
  { name: 'IN', value: 242 },
  { name: 'GB', value: 91 },
  { name: 'DE', value: 77 },
  { name: 'CA', value: 66 },
  { name: 'AU', value: 58 },
  { name: 'FR', value: 55 },
  { name: 'BR', value: 52 },
  { name: 'JP', value: 36 },
  { name: 'SG', value: 27 },
];
const exampleDevices = [
  { name: 'Mobile', value: 594 },
  { name: 'Desktop', value: 332 },
  { name: 'Tablet', value: 54 },
];

// What each column of the example row is, in the row's own order
const rowNotes = [
  'The code people see. Pick your own or get eight random characters.',
  'Where it sends them, in one redirect',
  'Clicks per day for two weeks. Today is orange.',
  'Clicks so far, out of the limit if it has one',
  'Copy, QR, edit, delete',
];

// From docs/PERFORMANCE.md, load tests on one laptop
const throughput = [
  { label: 'First version, one process', value: 1807, bar: 'bg-cat-other' },
  { label: 'This version, one worker', value: 6187, bar: 'bg-brand' },
  { label: 'This version, eight workers', value: 15336, bar: 'bg-field' },
];

const heroLines = ['Every click', 'is a hop.'];

export const LandingPage = () => {
  const { isAuthenticated } = useAuthStore();
  const [overview, setOverview] = useState(null);
  const [isLoadingOverview, setIsLoadingOverview] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const fetchOverview = async () => {
      setIsLoadingOverview(true);
      try {
        const { data } = await api.get('/api/public/overview');
        if (!cancelled) setOverview(data.data);
      } catch {
        if (!cancelled) setOverview(null);
      } finally {
        if (!cancelled) setIsLoadingOverview(false);
      }
    };

    fetchOverview();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-screen bg-page">
      {/* Hero: the whole first screen is the colour field */}
      <section className="bg-field text-on-field [--focus:var(--on-field)]" aria-labelledby="hero-heading">
        <header className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <Logo className="text-on-field" />
          <div className="flex items-center gap-2">
            <ThemeToggle tone="field" />
            {isAuthenticated ? (
              <Link to="/dashboard" className={buttonClass('onField', 'sm')} id="landing-dashboard-btn">
                Dashboard
              </Link>
            ) : (
              <Link to="/login" className={buttonClass('onField', 'sm')} id="landing-login-btn">
                Sign in
              </Link>
            )}
          </div>
        </header>

        <div className="mx-auto max-w-7xl px-5 pt-8 sm:px-8 lg:pt-14">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-end">
            <h1 id="hero-heading" className="text-display font-extrabold tracking-[-0.035em] font-stretch-condensed">
              {heroLines.map((line, i) => (
                <span key={line} className="block motion-safe:animate-rise" style={{ animationDelay: `${i * 110}ms` }}>
                  {line}
                </span>
              ))}
            </h1>
            <div className="pb-2 motion-safe:animate-rise-later">
              <p className="text-lg text-on-field-quiet sm:text-xl">
                Hop Lynk turns a long link into a short one, sends each visitor on in a single redirect, and shows
                you where every click came from: the site that sent it, the country and the device.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                {isAuthenticated ? (
                  <Link to="/dashboard" id="hero-cta-dashboard" className={buttonClass('inverse', 'lg')}>
                    Open dashboard
                  </Link>
                ) : (
                  <>
                    <DemoLoginButton variant="inverse" id="hero-demo-btn" />
                    <Link to="/signup" id="hero-cta-signup" className={buttonClass('onField', 'lg')}>
                      Create account
                    </Link>
                  </>
                )}
              </div>
            </div>
          </div>

          <figure className="mt-12 pb-10 lg:mt-16">
            <div className="hidden md:block">
              <HeroHops />
            </div>
            <div className="md:hidden">
              <HeroHops vertical />
            </div>
            <figcaption className="mt-8 text-sm text-on-field-quiet">
              How a click hops, drawn as an illustration. The sources and countries are examples, not live data.
            </figcaption>
          </figure>
        </div>
      </section>

      <main>
        {/* Live totals, from every account */}
        <section aria-labelledby="live-heading" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
          <h2 id="live-heading" className="flex items-center gap-3 text-base font-semibold text-quiet">
            <span className="h-2.5 w-2.5 rounded-full bg-signal motion-safe:animate-breathe" aria-hidden="true" />
            Live across Hop Lynk, refreshed each minute
          </h2>
          <div className="mt-8 grid gap-12 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-end">
            <div className="min-h-44">
              {isLoadingOverview ? (
                <div className="space-y-4" aria-hidden="true">
                  <div className="h-14 w-11/12 rounded-control bg-line motion-safe:animate-pulse" />
                  <div className="h-14 w-3/4 rounded-control bg-line motion-safe:animate-pulse" />
                </div>
              ) : overview ? (
                <>
                  <p className="text-4xl font-extrabold leading-[1.05] tracking-tight font-stretch-condensed text-ink sm:text-6xl">
                    <SettlingNumber value={overview.totalClicks.toLocaleString('en-US')} /> clicks have hopped through{' '}
                    <SettlingNumber value={overview.totalUrls.toLocaleString('en-US')} delay={200} /> short links.
                  </p>
                  <dl className="mt-8 grid max-w-xl grid-cols-2 gap-x-8 gap-y-5 text-base">
                    {[
                      ['Last 7 days', `${overview.clicksLast7Days.toLocaleString('en-US')} clicks`],
                      ['Links switched on', overview.activeLinks.toLocaleString('en-US')],
                      ['Top source, 30 days', overview.topReferrer],
                      ['Top country, 30 days', countryName(overview.topCountry)],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-faint">{label}</dt>
                        <dd className="text-xl font-bold text-ink">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </>
              ) : (
                <p className="text-2xl font-bold text-quiet">The live totals didn&apos;t load. Refresh the page to try again.</p>
              )}
            </div>
            {overview && (
              <div>
                <p className="mb-6 text-base font-semibold text-quiet">Clicks per day, last 14 days</p>
                <PulseStrip days={overview.clicksByDay} />
              </div>
            )}
          </div>
        </section>

        {/* The product, explained by its own parts */}
        <section aria-labelledby="tour-heading" className="bg-surface py-20 lg:py-28">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <h2 id="tour-heading" className="max-w-3xl text-5xl font-extrabold tracking-tight font-stretch-condensed text-ink sm:text-6xl">
              Each link gets its own row, and its own map of where the clicks came from.
            </h2>
            <p className="mt-4 text-base text-faint">These are the app&apos;s own parts, filled with example data.</p>

            <div className="mt-14 rounded-sheet bg-page p-3 sm:p-5">
              <div className={`hidden px-6 pb-3 md:grid ${ROW_GRID}`} aria-hidden="true">
                {rowNotes.map((note) => (
                  <p key={note} className="flex h-full flex-col justify-end text-sm text-quiet">
                    {note}
                    <span className="ml-1 mt-2 h-5 w-0.5 rounded-full bg-signal" />
                  </p>
                ))}
              </div>
              <div className="rounded-control bg-surface">
                <LinkRow
                  url={exampleLink}
                  preview
                  actions={
                    <span className="flex gap-1 text-faint" aria-hidden="true">
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-raised">
                        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                      </span>
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-raised">
                        <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M6 10a2 2 0 11-4 0 2 2 0 014 0zm6 0a2 2 0 11-4 0 2 2 0 014 0zm6 0a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                      </span>
                    </span>
                  }
                />
              </div>
              <ul className="mt-5 space-y-2 px-3 text-sm text-quiet md:hidden">
                {rowNotes.map((note) => (
                  <li key={note} className="flex gap-3">
                    <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-signal" aria-hidden="true" />
                    {note}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
              <div className="rounded-sheet bg-page p-5 sm:p-8">
                <HopFlow sources={exampleSources} countries={exampleCountries} devices={exampleDevices} total={980} />
              </div>
              <div className="flex flex-col gap-4 text-base text-quiet lg:pt-8">
                <p>
                  <strong className="text-ink">Ribbon widths are clicks.</strong> The six biggest sources and countries get their
                  own ribbon, and the rest share one called Other.
                </p>
                <p>Switch the right side to devices to see phones against laptops.</p>
              </div>
            </div>
          </div>
        </section>

        {/* Built to scale, with the numbers from the load tests */}
        <section aria-labelledby="scale-heading" className="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
          <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div>
              <h2 id="scale-heading" className="text-5xl font-extrabold tracking-tight font-stretch-condensed text-ink sm:text-6xl">
                Built for the traffic a short link gets.
              </h2>
              <p className="mt-5 max-w-xl text-lg text-quiet">
                Nearly every request to a shortener is a redirect, and every redirect is a click to count. Hop Lynk serves
                redirects from memory, writes clicks in batches, and reads analytics from daily totals.
              </p>
            </div>

            <figure className="self-end lg:row-span-2">
              <p className="text-[clamp(4.5rem,11vw,10rem)] font-extrabold leading-[0.85] tracking-[-0.02em] font-stretch-condensed text-ink">15,336</p>
              <figcaption className="mt-3 text-xl font-semibold text-quiet">redirects a second, from eight workers on one laptop</figcaption>
              <ul className="mt-10 space-y-4" aria-label="Redirects per second, by version">
                {throughput.map((row) => (
                  <li key={row.label} className="grid grid-cols-[minmax(0,13rem)_1fr] items-center gap-4 text-base max-sm:grid-cols-1 max-sm:gap-1">
                    <span className="text-quiet">{row.label}</span>
                    <span className="flex items-center gap-3">
                      <span
                        className={`h-3 origin-left rounded-full motion-safe:animate-unfurl ${row.bar}`}
                        style={{ width: `calc((100% - 4.5rem) * ${row.value / 15336})` }}
                      />
                      <span className="font-bold tabular-nums text-ink">{row.value.toLocaleString('en-US')}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </figure>
            <dl className="grid gap-8 sm:grid-cols-2 lg:col-start-1 lg:row-start-2">
              <div>
                <dt className="text-base text-quiet">Analytics page, for a link with a million clicks</dt>
                <dd className="mt-1 text-6xl font-extrabold tracking-tight font-stretch-condensed text-ink">23 ms</dd>
              </div>
              <div>
                <dt className="text-base text-quiet">Database round trips per 1,000 clicks, one worker</dt>
                <dd className="mt-1 text-6xl font-extrabold tracking-tight font-stretch-condensed text-ink">6.7</dd>
              </div>
            </dl>
          </div>
          <p className="mt-12 max-w-3xl text-sm text-faint">
            Load tests with autocannon on an Apple M4 Pro laptop, with MongoDB in memory on the same machine. The method and the raw
            numbers are in{' '}
            <a href={PERFORMANCE_DOC} className="font-semibold text-brand underline decoration-2 underline-offset-4">
              docs/PERFORMANCE.md
            </a>
            .
          </p>
        </section>

        {/* Closing: the two ways in */}
        {!isAuthenticated && (
          <section className="bg-field text-on-field [--focus:var(--on-field)]" aria-labelledby="start-heading">
            <div className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-8 px-5 py-20 sm:px-8">
              <h2 id="start-heading" className="max-w-3xl text-5xl font-extrabold tracking-tight font-stretch-condensed sm:text-7xl">
                See your own clicks hop.
              </h2>
              <div className="flex flex-wrap gap-3">
                <DemoLoginButton variant="inverse" id="closing-demo-btn" />
                <Link to="/signup" className={buttonClass('onField', 'lg')}>
                  Create account
                </Link>
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-10 text-sm text-faint sm:px-8">
        <Logo className="text-ink" />
        <span>© {new Date().getFullYear()} Hop Lynk</span>
      </footer>
    </div>
  );
};
