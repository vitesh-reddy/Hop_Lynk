import { Link } from 'react-router-dom';
import { LinkStatus } from '../ui/Badge';
import { PulseStrip } from '../analytics/PulseStrip';
import { daysEndingToday, formatDate, splitDestination } from '../../utils/formatters';

// The row's columns, shared with the landing page's annotated copy of a row
// On a phone: code and actions, then the destination, then the days and the clicks
export const ROW_GRID =
  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 md:grid-cols-[minmax(0,16rem)_minmax(0,1fr)_7.5rem_6.5rem_5.5rem] md:gap-6';

const codeClass = 'block truncate rounded-control font-mono text-xl font-semibold tracking-tight text-brand font-stretch-[85%]';

const lockIcon = (
  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
  </svg>
);

/**
 * One link: its short code set large, where it goes, its last 14 days and its
 * clicks. `actions` fills the last column. A `preview` row, as on the landing
 * page, shows its code without linking to the analytics.
 */
export const LinkRow = ({ url, actions, preview = false }) => {
  const { domain, path } = splitDestination(url.originalUrl);
  const days = url.clicksLast14Days ? daysEndingToday(url.clicksLast14Days) : [];

  return (
    <div className={`px-5 py-5 sm:px-6 ${ROW_GRID}`}>
      {/* Code and markers */}
      <div className="min-w-0 max-md:row-start-1">
        {preview ? (
          <span className={codeClass}>/r/{url.shortCode}</span>
        ) : (
          <Link to={`/analytics/${url._id}`} className={`${codeClass} hover:underline decoration-2 underline-offset-4`} title="Open analytics">
            /r/{url.shortCode}
          </Link>
        )}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-faint">
          <LinkStatus url={url} />
          {url.isProtected && (
            <span className="inline-flex items-center gap-1 font-semibold text-quiet">
              {lockIcon}
              Password
            </span>
          )}
          {url.expiresAt && <span>Expires {formatDate(url.expiresAt)}</span>}
        </div>
      </div>

      {/* Destination: the domain strong, the rest quieter */}
      <a
        href={url.originalUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="flex min-w-0 items-baseline rounded-control text-base max-md:col-span-2 max-md:row-start-2"
        title={url.originalUrl}
      >
        <span className="shrink-0 font-semibold text-ink">{domain}</span>
        <span className="truncate text-faint">{path}</span>
      </a>

      {/* Last 14 days, today in orange */}
      <div className="max-md:row-start-3 max-md:w-28">
        <PulseStrip days={days} size="mini" />
      </div>

      {/* Clicks, out of the limit when there is one */}
      <p className="whitespace-nowrap text-right tabular-nums max-md:row-start-3">
        <span className="text-2xl font-extrabold text-ink">{url.totalClicks.toLocaleString('en-US')}</span>
        {url.maxClicks ? (
          <span className="block text-sm text-faint">of {url.maxClicks.toLocaleString('en-US')}</span>
        ) : (
          <span className="block text-sm text-faint">clicks</span>
        )}
      </p>

      <div className="flex items-center justify-end gap-1 max-md:col-start-2 max-md:row-start-1">{actions}</div>
    </div>
  );
};
