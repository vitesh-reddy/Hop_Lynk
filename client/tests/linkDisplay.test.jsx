import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Route } from 'react-router-dom';
import api from '../src/services/api.js';
import { useAuthStore } from '../src/store/authStore.js';
import { LinkStatus } from '../src/components/ui/Badge.jsx';
import { LinkRow } from '../src/components/urls/LinkRow.jsx';
import { LinkList } from '../src/components/urls/LinkList.jsx';
import { BarList } from '../src/components/analytics/BarList.jsx';
import { PulseStrip } from '../src/components/analytics/PulseStrip.jsx';
import { AnalyticsPage } from '../src/pages/AnalyticsPage.jsx';
import { LandingPage } from '../src/pages/LandingPage.jsx';
import { countryName, daysEndingToday, formatDay, formatShare, splitDestination } from '../src/utils/formatters.js';
import { renderAt, httpError, ownUser } from './helpers.jsx';

vi.mock('../src/services/api.js', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn(), defaults: { baseURL: '' } },
}));

const DAY_MS = 24 * 60 * 60 * 1000;

const link = {
  _id: 'l6',
  shortCode: 'brochure',
  originalUrl: 'https://cdn.example.net/brochure-2026.pdf',
  isActive: true,
  totalClicks: 260,
  maxClicks: null,
  isProtected: false,
  expiresAt: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  clicksLast14Days: [2, 6, 4, 9, 6, 3, 6, 7, 5, 4, 8, 11, 27, 10],
};

const analytics = {
  url: { ...link, maxClicks: 5000, isProtected: true, expiresAt: new Date(Date.now() + 20 * DAY_MS).toISOString() },
  stats: { totalClicks: 260, uniqueVisitors: 214, uniqueCountries: 9, lastVisitedAt: null },
  charts: {
    byBrowser: [{ name: 'Chrome', value: 140 }, { name: 'Safari', value: 60 }],
    byOS: [],
    byDevice: [{ name: 'Mobile', value: 160 }],
    byCountry: [{ name: 'US', value: 80 }],
    byReferrer: [{ name: 'Instagram', value: 48 }],
    clicksByDay: [{ date: '2026-12-11', clicks: 4 }, { date: '2026-12-12', clicks: 6 }],
  },
  recent: [
    { _id: 'c1', timestamp: new Date().toISOString(), browser: 'Chrome', os: 'Android', device: 'Mobile', country: 'IN', referrer: 'https://l.instagram.com/', source: 'Instagram' },
    { _id: 'c2', timestamp: new Date().toISOString(), browser: 'Safari', os: 'iOS', device: 'Mobile', country: 'US', referrer: 'https://news.ycombinator.com/' },
  ],
};

const days = (counts) => counts.map((clicks, i) => ({ date: `2026-12-${String(i + 1).padStart(2, '0')}`, clicks }));

describe('formatters', () => {
  it('writes a share as a whole percentage, and a sliver as under 1%', () => {
    expect(formatShare(162, 542)).toBe('30%');
    expect(formatShare(1, 400)).toBe('<1%');
    expect(formatShare(0, 400)).toBe('0%');
    expect(formatShare(5, 0)).toBe('0%');
  });

  it('splits a destination into its domain and the rest', () => {
    expect(splitDestination('https://www.shop.example.com/winter-sale?ref=x#top')).toEqual({ domain: 'shop.example.com', path: '/winter-sale?ref=x#top' });
    expect(splitDestination('https://example.com/')).toEqual({ domain: 'example.com', path: '' });
    expect(splitDestination('not a url')).toEqual({ domain: 'not a url', path: '' });
  });

  it('names a country from its code, and keeps anything else', () => {
    expect(countryName('GB')).toBe('United Kingdom');
    expect(countryName('Unknown')).toBe('Unknown');
  });

  it('dates a run of daily counts so that it ends today', () => {
    const now = Date.parse('2026-12-13T09:00:00Z');
    expect(daysEndingToday([1, 2, 3], now)).toEqual([
      { date: '2026-12-11', clicks: 1 },
      { date: '2026-12-12', clicks: 2 },
      { date: '2026-12-13', clicks: 3 },
    ]);
    expect(formatDay('2026-12-11')).toBe('Dec 11');
  });
});

describe('LinkStatus', () => {
  it.each([
    ['Off', { isActive: false }],
    ['Expired', { expiresAt: new Date(Date.now() - DAY_MS).toISOString() }],
    ['Limit reached', { maxClicks: 260 }],
    ['Live', { maxClicks: 5000, expiresAt: new Date(Date.now() + DAY_MS).toISOString() }],
  ])('reads %s', (label, changes) => {
    render(<LinkStatus url={{ ...link, ...changes }} />);
    expect(screen.getByText(label)).toBeTruthy();
  });
});

describe('LinkRow', () => {
  const renderRow = (url, props = {}) => renderAt('/dashboard', [<Route key="d" path="/dashboard" element={<LinkRow url={url} {...props} />} />]);

  it('sets the domain apart from the path and links the code to its analytics', () => {
    renderRow(link);
    expect(screen.getByText('cdn.example.net')).toBeTruthy();
    expect(screen.getByText('/brochure-2026.pdf')).toBeTruthy();
    expect(screen.getByRole('link', { name: '/r/brochure' }).getAttribute('href')).toBe('/analytics/l6');
    expect(screen.getByRole('img', { name: '108 clicks over 14 days' })).toBeTruthy();
  });

  it('shows a click-limited link as clicks of its limit', () => {
    renderRow({ ...link, maxClicks: 5000 });
    expect(screen.getByText('260')).toBeTruthy();
    expect(screen.getByText('of 5,000')).toBeTruthy();
    expect(screen.queryByText('clicks')).toBeNull();
  });

  it('marks a password-protected link and its expiry', () => {
    renderRow({ ...link, isProtected: true, expiresAt: '2027-01-02T10:00:00.000Z' });
    expect(screen.getByText('Password')).toBeTruthy();
    expect(screen.getByText('Expires Jan 2, 2027')).toBeTruthy();
  });

  it('shows neither mark on a plain link', () => {
    renderRow(link);
    expect(screen.queryByText('Password')).toBeNull();
    expect(screen.queryByText(/^Expires/)).toBeNull();
    expect(screen.getByText('clicks')).toBeTruthy();
  });

  it('shows the code without a link in a preview, and an empty strip without daily counts', () => {
    renderRow({ ...link, clicksLast14Days: undefined }, { preview: true });
    expect(screen.queryByRole('link', { name: '/r/brochure' })).toBeNull();
    expect(screen.getByText('/r/brochure')).toBeTruthy();
    expect(screen.getByRole('img', { name: '0 clicks over 0 days' })).toBeTruthy();
  });
});

describe('LinkList', () => {
  const renderList = (urls, props = {}) =>
    renderAt('/dashboard', [
      <Route key="d" path="/dashboard" element={<LinkList urls={urls} onUpdated={vi.fn()} onDelete={vi.fn()} onToggle={vi.fn()} onQR={vi.fn()} {...props} />} />,
    ]);

  it('closes the actions menu on Escape, or on a click elsewhere', () => {
    renderList([link]);
    fireEvent.click(screen.getByRole('button', { name: 'More actions for /r/brochure' }));
    expect(screen.getByRole('menu')).toBeTruthy();

    fireEvent.keyDown(document, { key: 'Enter' });
    expect(screen.getByRole('menu')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'More actions for /r/brochure' }));
    fireEvent.click(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('closes the menu when its own button is clicked again', () => {
    renderList([link]);
    const button = screen.getByRole('button', { name: 'More actions for /r/brochure' });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('flashes a link that was just created', () => {
    renderList([link], { freshId: 'l6' });
    expect(screen.getByText('/r/brochure').closest('li').className).toContain('animate-flash');
  });

  it('points at the create bar when there are no links yet', () => {
    renderList([]);
    expect(screen.getByRole('heading', { name: 'No links yet' })).toBeTruthy();
    expect(screen.getByText(/Paste a long link in the bar above/)).toBeTruthy();
  });

  it('says what search looks at when nothing matches', () => {
    renderList([], { search: 'spring' });
    expect(screen.getByRole('heading', { name: 'No links match “spring”' })).toBeTruthy();
    expect(screen.getByText('Search looks at the destination, the short code and the alias.')).toBeTruthy();
  });
});

describe('BarList', () => {
  it('lists each row with its value, and its share on hover', () => {
    render(<BarList id="b" title="Browsers" data={[{ name: 'Chrome', value: 1416 }, { name: 'Safari', value: 156 }]} />);
    expect(screen.getByRole('heading', { name: 'Browsers' })).toBeTruthy();
    expect(screen.getByText('1,416')).toBeTruthy();
    expect(screen.getByText('Safari').closest('li').title).toBe('Safari: 10% of clicks');
  });

  it.each([[[]], [undefined]])('says there are no clicks yet for %j', (data) => {
    render(<BarList id="b" title="Referrers" data={data} />);
    expect(screen.getByText('No clicks yet')).toBeTruthy();
  });
});

describe('PulseStrip', () => {
  it('describes the days for screen readers and lists them in a table', () => {
    render(<PulseStrip days={days([1200, 34])} />);
    expect(screen.getByRole('img', { name: '1,234 clicks over 2 days' })).toBeTruthy();
    expect(screen.getByRole('table')).toBeTruthy();
    expect(screen.getAllByText('Dec 1').length).toBe(2);
  });

  it('labels the peak and today, and the hovered day with its date', () => {
    const { container } = render(<PulseStrip days={days([3, 9, 4, 2, 1, 5])} />);
    const columns = container.querySelectorAll('[role="img"] > span');
    expect(columns[1].textContent).toBe('9');
    expect(columns[5].textContent).toBe('5');

    fireEvent.mouseEnter(columns[2]);
    expect(columns[2].textContent).toBe('Dec 3: 4');
    expect(columns[1].querySelector('span:last-child').className).toContain('invisible');

    fireEvent.mouseLeave(container.querySelector('[role="img"]'));
    expect(columns[2].textContent).toBe('');
  });

  it('leaves the peak unlabelled when it sits next to today', () => {
    const { container } = render(<PulseStrip days={days([3, 4, 2, 9, 5])} />);
    const columns = container.querySelectorAll('[role="img"] > span');
    expect(columns[3].textContent).toBe('');
    expect(columns[4].textContent).toBe('5');
  });

  it('marks today in orange', () => {
    const { container } = render(<PulseStrip days={days([3, 4])} />);
    const bars = container.querySelectorAll('[role="img"] > span > span:first-child');
    expect(bars[1].className).toContain('bg-signal');
    expect(bars[0].className).toContain('bg-brand');
  });

  it('says when there is nothing to show', () => {
    render(<PulseStrip days={days([0, 0])} />);
    expect(screen.getByText('No clicks in these days yet')).toBeTruthy();
  });

  it('draws a quiet fortnight in a row as grey dots, each with its day in a tooltip', () => {
    const { container } = render(<PulseStrip days={days([0, 0, 0])} size="mini" />);
    const columns = container.querySelectorAll('[role="img"] > span');
    expect(columns).toHaveLength(3);
    expect(columns[0].title).toBe('Dec 1: 0 clicks');
    expect(columns[2].firstChild.className).toContain('bg-line');
    expect(screen.queryByRole('table')).toBeNull();
  });
});

describe('AnalyticsPage', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: ownUser, isAuthenticated: true, isLoading: false });
  });

  const renderAnalytics = () =>
    renderAt('/analytics/l6', [<Route key="a" path="/analytics/:urlId" element={<AnalyticsPage />} />]);

  it('shows unique visitors, the hop flow, the pulse, the CSV export and the recent sources', async () => {
    api.get.mockResolvedValue({ data: { data: analytics } });
    renderAnalytics();

    expect(await screen.findByText('Unique visitors')).toBeTruthy();
    expect(screen.getByText('214')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'How the clicks hopped' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Instagram: 48 clicks, 18%' })).toBeTruthy();
    expect(screen.getByRole('img', { name: '10 clicks over 2 days' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Export clicks (CSV)' }).getAttribute('href')).toBe('/api/analytics/l6/clicks.csv');
    // A click with a source shows it; an older click without one shows its raw referrer
    expect(screen.getByRole('cell', { name: 'Instagram' })).toBeTruthy();
    expect(screen.getByRole('cell', { name: 'https://news.ycombinator.com/' })).toBeTruthy();
    expect(screen.getByRole('cell', { name: 'India' })).toBeTruthy();
    expect(screen.getByText('Never')).toBeTruthy();
  });

  it('settles a last click with a space in it, such as 2h ago', async () => {
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    api.get.mockResolvedValue({ data: { data: { ...analytics, stats: { ...analytics.stats, lastVisitedAt: twoHoursAgo } } } });
    const { container } = renderAnalytics();

    expect(await screen.findByText('2h ago')).toBeTruthy();
    const settled = [...container.querySelectorAll('dd [aria-hidden="true"]')].at(-1).textContent;
    expect(settled).toBe('2h\u00a0ago');
  });

  it('marks each recent source with its ribbon colour', async () => {
    api.get.mockResolvedValue({ data: { data: analytics } });
    renderAnalytics();

    const instagram = await screen.findByRole('cell', { name: 'Instagram' });
    expect(instagram.querySelector('span').className).toContain('bg-cat-1');
    expect(screen.getByRole('cell', { name: 'https://news.ycombinator.com/' }).querySelector('span').className).toContain('bg-cat-other');
  });

  it('shows the click limit, password and expiry under the code', async () => {
    api.get.mockResolvedValue({ data: { data: analytics } });
    renderAnalytics();

    expect(await screen.findByText('Stops after 5,000 clicks')).toBeTruthy();
    expect(screen.getByText('Password protected')).toBeTruthy();
    expect(screen.getByText(/^Expires /)).toBeTruthy();
  });

  it('leaves those out for a plain link', async () => {
    api.get.mockResolvedValue({ data: { data: { ...analytics, url: link, recent: [] } } });
    renderAnalytics();

    expect(await screen.findByText('brochure')).toBeTruthy();
    expect(screen.queryByText(/Stops after/)).toBeNull();
    expect(screen.queryByText('Password protected')).toBeNull();
    expect(screen.queryByText('Recent clicks')).toBeNull();
  });

  it('shows the error with a way back', async () => {
    api.get.mockRejectedValue(httpError(404, 'URL not found'));
    renderAnalytics();

    expect(await screen.findByText('URL not found')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Back to links' })).toBeTruthy();
  });
});

describe('LandingPage', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: null, isAuthenticated: false, isLoading: false });
  });

  const overview = { totalUrls: 8, activeLinks: 7, totalClicks: 3700, clicksLast7Days: 973, topReferrer: 'Mastodon', topCountry: 'JP' };

  it('tells the live totals as a sentence and pulses the last 14 days', async () => {
    const clicksByDay = Array.from({ length: 14 }, (_, i) => ({ date: `2026-12-${String(i + 1).padStart(2, '0')}`, clicks: 10 }));
    api.get.mockResolvedValue({ data: { data: { ...overview, clicksByDay } } });
    renderAt('/', [<Route key="home" path="/" element={<LandingPage />} />]);

    expect(await screen.findByRole('img', { name: '140 clicks over 14 days' })).toBeTruthy();
    expect(screen.getByText('3,700')).toBeTruthy();
    expect(screen.getByText('973 clicks')).toBeTruthy();
    expect(screen.getByText('Mastodon')).toBeTruthy();
    expect(screen.getByText('Japan')).toBeTruthy();
  });

  it('says the totals did not load when the overview fails', async () => {
    api.get.mockRejectedValue(httpError(500));
    renderAt('/', [<Route key="home" path="/" element={<LandingPage />} />]);

    expect(await screen.findByText("The live totals didn't load. Refresh the page to try again.")).toBeTruthy();
    expect(screen.queryByText('Clicks per day, last 14 days')).toBeNull();
  });

  it('labels the hero flow as an illustration and names the load tests behind the numbers', async () => {
    api.get.mockResolvedValue({ data: { data: { ...overview, clicksByDay: [] } } });
    renderAt('/', [<Route key="home" path="/" element={<LandingPage />} />]);

    expect(await screen.findByText(/drawn as an illustration\. The sources and countries are examples, not live data\./)).toBeTruthy();
    expect(screen.getAllByText('15,336')).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'docs/PERFORMANCE.md' }).getAttribute('href')).toContain('/docs/PERFORMANCE.md');
  });
});
