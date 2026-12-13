import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { useAnalytics } from '../hooks/useAnalytics';
import { DashboardLayout } from '../layouts/DashboardLayout';
import { HopFlow, sourceSwatch } from '../components/analytics/HopFlow';
import { PulseStrip } from '../components/analytics/PulseStrip';
import { BarList } from '../components/analytics/BarList';
import { QRCodeModal } from '../components/urls/QRCodeModal';
import { SettlingNumber } from '../components/ui/SettlingNumber';
import { Skeleton } from '../components/ui/Skeleton';
import { LinkStatus } from '../components/ui/Badge';
import { Button, buttonClass } from '../components/ui/Button';
import api from '../services/api';
import { formatRelativeDate, formatDate, formatNumber, buildShortUrl, splitDestination, countryName } from '../utils/formatters';

const Section = ({ title, id, children, aside }) => (
  <section aria-labelledby={id} className="mt-16 first:mt-0">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <h2 id={id} className="text-4xl font-extrabold tracking-tight font-stretch-condensed text-ink">{title}</h2>
      {aside}
    </div>
    {children}
  </section>
);

export const AnalyticsPage = () => {
  const { urlId } = useParams();
  const navigate = useNavigate();
  const { data, isLoading, error } = useAnalytics(urlId);
  const [showQr, setShowQr] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildShortUrl(data.url.shortCode));
      toast.success('Copied to clipboard');
    } catch {
      toast.error('Failed to copy');
    }
  };

  if (error) {
    return (
      <DashboardLayout
        header={<h1 className="text-5xl font-extrabold tracking-tight font-stretch-condensed sm:text-6xl">{error}</h1>}
      >
        <Button variant="secondary" onClick={() => navigate('/dashboard')}>Back to links</Button>
      </DashboardLayout>
    );
  }

  const url = data?.url;
  const stats = data?.stats;
  const charts = data?.charts;
  const recent = data?.recent;
  const destination = url ? splitDestination(url.originalUrl) : null;
  // The log marks each click's source with its ribbon's colour
  const swatch = charts ? sourceSwatch(charts.byReferrer, stats.totalClicks) : null;

  const figures = [
    { label: 'Clicks', value: formatNumber(stats?.totalClicks ?? 0) },
    { label: 'Unique visitors', value: formatNumber(stats?.uniqueVisitors ?? 0) },
    { label: 'Countries', value: formatNumber(stats?.uniqueCountries ?? 0) },
    { label: 'Last click', value: formatRelativeDate(stats?.lastVisitedAt) },
  ];

  const header = (
    <>
      <Link
        to="/dashboard"
        id="analytics-back-btn"
        className="-ml-2 inline-flex items-center gap-1 rounded-full px-2 py-1 text-sm font-semibold text-on-field-quiet hover:text-on-field"
      >
        <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" />
        </svg>
        All links
      </Link>

      {isLoading ? (
        <div className="mt-6 space-y-4" aria-hidden="true">
          <div className="h-20 w-2/3 rounded-sheet bg-field-deep motion-safe:animate-pulse" />
          <div className="h-7 w-1/2 rounded-control bg-field-deep motion-safe:animate-pulse" />
          <div className="h-11 w-80 rounded-full bg-field-deep motion-safe:animate-pulse" />
        </div>
      ) : (
        <>
          <h1 className="mt-5 break-all font-mono text-[clamp(2rem,11vw,5.5rem)] leading-none tracking-tight font-stretch-condensed motion-safe:animate-rise">
            <span className="font-light">/r/</span>
            <span className="font-bold">{url.shortCode}</span>
          </h1>
          <a
            href={url.originalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 flex max-w-full items-baseline text-xl sm:text-2xl"
            title={url.originalUrl}
          >
            <span className="mr-2 shrink-0 text-on-field-quiet" aria-hidden="true">to</span>
            <span className="shrink-0 font-bold">{destination.domain}</span>
            <span className="truncate text-on-field-quiet">{destination.path}</span>
          </a>

          <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-base text-on-field-quiet">
            <LinkStatus url={url} className="rounded-full bg-on-field px-3 py-1" />
            <span>Created {formatDate(url.createdAt)}</span>
            {url.expiresAt && <span>Expires {formatDate(url.expiresAt)}</span>}
            {url.maxClicks && <span>Stops after {url.maxClicks.toLocaleString('en-US')} clicks</span>}
            {url.isProtected && <span>Password protected</span>}
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <Button variant="inverse" onClick={handleCopy} id="analytics-copy-btn">
              Copy short link
            </Button>
            <Button variant="onField" onClick={() => setShowQr(true)} id="analytics-qr-btn">
              QR code
            </Button>
            <a
              href={`${api.defaults.baseURL}/api/analytics/${urlId}/clicks.csv`}
              download
              id="analytics-export-csv"
              className={buttonClass('onField')}
            >
              Export clicks (CSV)
            </a>
          </div>
        </>
      )}
    </>
  );

  return (
    <DashboardLayout header={header}>
      {/* Figures */}
      <dl className="grid grid-cols-2 gap-x-6 gap-y-8 lg:grid-cols-4">
        {figures.map(({ label, value }, i) => (
          <div key={label} className="min-w-0">
            <dt className="text-base font-semibold text-faint">{label}</dt>
            <dd className="mt-1 truncate text-5xl font-extrabold tracking-tight font-stretch-condensed text-ink sm:text-6xl">
              {isLoading ? <Skeleton className="mt-2 h-12 w-24" /> : <SettlingNumber value={value} delay={i * 120} />}
            </dd>
          </div>
        ))}
      </dl>

      {isLoading ? (
        <div className="mt-16 space-y-6" aria-hidden="true">
          <Skeleton className="h-96 rounded-sheet" />
          <Skeleton className="h-48 rounded-sheet" />
        </div>
      ) : (
        <div className="mt-16">
          <Section id="flow-heading" title="How the clicks hopped">
            <div className="rounded-sheet bg-surface px-3 py-5 sm:p-8">
              <HopFlow
                sources={charts.byReferrer}
                countries={charts.byCountry}
                devices={charts.byDevice}
                total={stats.totalClicks}
                recent={recent}
              />
            </div>
          </Section>

          <Section id="pulse-heading" title="Pulse" aside={<p className="text-base text-faint">Clicks per day, last 30 days</p>}>
            <div className="rounded-sheet bg-surface px-5 pb-6 pt-10 sm:px-8">
              <PulseStrip days={charts.clicksByDay} />
            </div>
          </Section>

          <Section id="breakdowns-heading" title="What they used">
            <div className="grid gap-x-14 gap-y-10 rounded-sheet bg-surface p-5 sm:p-8 md:grid-cols-3">
              <BarList id="chart-browsers" title="Browsers" data={charts.byBrowser} />
              <BarList id="chart-os" title="Operating systems" data={charts.byOS} />
              <BarList id="chart-devices" title="Devices" data={charts.byDevice} />
            </div>
          </Section>

          {recent.length > 0 && (
            <Section id="recent-heading" title="Recent clicks" aside={<p className="text-base text-faint">The 10 latest, newest first</p>}>
              <div className="overflow-x-auto rounded-sheet bg-surface pb-4">
                <table className="w-full text-sm sm:min-w-[40rem] sm:text-base">
                  <thead>
                    <tr className="text-left text-sm text-faint">
                      {['When', 'From', 'Country', 'Device', 'Browser', 'OS'].map((h, i) => (
                        <th key={h} scope="col" className={`px-3 pb-3 pt-6 font-semibold first:pl-5 sm:px-4 sm:first:pl-8 ${i > 2 ? 'max-sm:hidden' : ''}`}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {recent.map((click, i) => (
                      <tr key={click._id} className="odd:bg-raised/70">
                        <td className="whitespace-nowrap px-3 py-3 pl-5 font-semibold tabular-nums text-ink sm:px-4 sm:pl-8">
                          {i === 0 && <span className="mr-2 inline-block h-2 w-2 rounded-full bg-signal align-middle" aria-hidden="true" />}
                          {formatRelativeDate(click.timestamp)}
                        </td>
                        <td className="max-w-36 truncate px-3 py-3 font-semibold text-ink sm:max-w-56 sm:px-4" title={click.referrer}>
                          <span className={`mr-2 inline-block h-2.5 w-2.5 rounded-full align-middle ${swatch(click.source)}`} aria-hidden="true" />
                          {click.source || click.referrer}
                        </td>
                        <td className="px-3 py-3 text-quiet sm:px-4">{countryName(click.country)}</td>
                        <td className="px-3 py-3 text-quiet max-sm:hidden sm:px-4">{click.device}</td>
                        <td className="px-3 py-3 text-quiet max-sm:hidden sm:px-4">{click.browser}</td>
                        <td className="px-3 py-3 text-quiet max-sm:hidden sm:px-4">{click.os}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>
          )}
        </div>
      )}

      <QRCodeModal isOpen={showQr} onClose={() => setShowQr(false)} url={url} />
    </DashboardLayout>
  );
};
