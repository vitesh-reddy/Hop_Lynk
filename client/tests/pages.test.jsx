import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import api from '../src/services/api.js';
import { useAuthStore } from '../src/store/authStore.js';
import App from '../src/App.jsx';
import { ProtectedRoute } from '../src/components/shared/ProtectedRoute.jsx';
import { Navbar } from '../src/components/shared/Navbar.jsx';
import { ThemeToggle } from '../src/components/shared/ThemeToggle.jsx';
import { QRCodeModal } from '../src/components/urls/QRCodeModal.jsx';
import { UrlPagination } from '../src/components/urls/UrlPagination.jsx';
import { LinkList } from '../src/components/urls/LinkList.jsx';
import { AnalyticsPage } from '../src/pages/AnalyticsPage.jsx';
import { DashboardPage } from '../src/pages/DashboardPage.jsx';
import { LinkExpiredPage } from '../src/pages/LinkExpiredPage.jsx';
import { LinkNotFoundPage } from '../src/pages/LinkNotFoundPage.jsx';
import { LoginPage } from '../src/pages/LoginPage.jsx';
import { SignupPage } from '../src/pages/SignupPage.jsx';
import { renderAt, httpError, ownUser } from './helpers.jsx';

vi.mock('../src/services/api.js', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn(), defaults: { baseURL: '' } },
}));

const link = {
  _id: 'l1',
  shortCode: 'devfest',
  originalUrl: 'https://events.example.org/devfest-2026/register',
  customAlias: 'devfest',
  isActive: true,
  totalClicks: 760,
  maxClicks: null,
  isProtected: false,
  expiresAt: null,
  createdAt: '2026-12-01T10:00:00.000Z',
  clicksLast14Days: Array(14).fill(3),
};

const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

const stubClipboard = (writeText) => vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } });

describe('App routes', () => {
  // A fresh page load, before the session check has answered
  beforeEach(() => {
    useAuthStore.setState({ user: null, isAuthenticated: false, isLoading: true });
  });

  it('serves the unlock page at /unlock/:shortCode without signing in', async () => {
    api.get.mockRejectedValue(httpError(401));
    window.history.pushState({}, '', '/unlock/launch');
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'This link has a password' })).toBeTruthy();
    expect(screen.getByText('/r/launch')).toBeTruthy();
  });

  it('serves the profile page at /profile to a signed-in user', async () => {
    api.get.mockResolvedValue({ data: { success: true, data: ownUser } });
    window.history.pushState({}, '', '/profile');
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Profile' })).toBeTruthy();
    expect(window.location.pathname).toBe('/profile');
  });
});

describe('closed link pages', () => {
  it('explains an ended link', () => {
    renderAt('/link-expired', [<Route key="e" path="/link-expired" element={<LinkExpiredPage />} />]);
    expect(screen.getByRole('heading', { name: 'This link has ended' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Go to Hop Lynk' })).toBeTruthy();
  });

  it('explains a missing link', () => {
    renderAt('/link-not-found', [<Route key="n" path="/link-not-found" element={<LinkNotFoundPage />} />]);
    expect(screen.getByRole('heading', { name: 'No link uses this short code' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open dashboard' })).toBeTruthy();
  });
});

describe('sign in and sign up', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: null, isAuthenticated: false, isLoading: false });
  });

  it('confirms a sign-in and opens the dashboard', async () => {
    api.post.mockResolvedValue({ data: { success: true, data: ownUser } });
    const success = vi.spyOn(toast, 'success');
    renderAt('/login', [<Route key="l" path="/login" element={<LoginPage />} />]);

    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeTruthy();
    type('Email address', 'sam@example.com');
    type('Password', 'correct-horse-battery');
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(screen.getByTestId('path').textContent).toBe('/dashboard'));
    expect(success).toHaveBeenCalledWith('Signed in');
  });

  it('confirms a new account and opens the dashboard', async () => {
    api.post.mockResolvedValue({ data: { success: true, data: ownUser } });
    const success = vi.spyOn(toast, 'success');
    renderAt('/signup', [<Route key="s" path="/signup" element={<SignupPage />} />]);

    expect(screen.getByPlaceholderText('Your name')).toBeTruthy();
    type('Full name', 'Sam Lee');
    type('Email address', 'sam@example.com');
    type('Password', 'correct-horse-battery');
    type('Confirm password', 'correct-horse-battery');
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => expect(screen.getByTestId('path').textContent).toBe('/dashboard'));
    expect(success).toHaveBeenCalledWith('Account created');
  });

  it('names the show-password button on the sign-up form after what it does', () => {
    renderAt('/signup', [<Route key="s" path="/signup" element={<SignupPage />} />]);
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(screen.getByLabelText('Password').type).toBe('text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toBeTruthy();
  });

  it('shows the loading dots while the session is checked', () => {
    useAuthStore.setState({ isLoading: true });
    renderAt('/dashboard', [<Route key="d" path="/dashboard" element={<ProtectedRoute><p>Dashboard</p></ProtectedRoute>} />]);
    expect(screen.getByRole('img', { name: 'Loading' })).toBeTruthy();
  });
});

describe('Navbar', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: ownUser, isAuthenticated: true, isLoading: false });
  });

  const renderNavbar = (path = '/dashboard') =>
    renderAt(path, [
      <Route key="d" path="/dashboard" element={<Navbar />} />,
      <Route key="a" path="/analytics/:urlId" element={<Navbar />} />,
      <Route key="p" path="/profile" element={<p>Profile page</p>} />,
      <Route key="l" path="/login" element={<p>Login page</p>} />,
    ]);

  it('links to the profile from the top bar', async () => {
    renderNavbar();

    fireEvent.click(screen.getByRole('link', { name: 'Profile' }));

    await waitFor(() => expect(screen.getByTestId('path').textContent).toBe('/profile'));
  });

  it('marks Links as the current page on an analytics page', () => {
    renderNavbar('/analytics/l1');
    expect(screen.getByRole('link', { name: 'Links' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Profile' }).getAttribute('aria-current')).toBeNull();
  });

  it('shows who is signed in, and closes the menu on Escape or a click outside', () => {
    const { container } = renderNavbar();

    fireEvent.click(screen.getByRole('button', { name: /Sam Lee/ }));
    expect(screen.getByText('sam@example.com')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Enter' });
    expect(screen.getByText('sam@example.com')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByText('sam@example.com')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Sam Lee/ }));
    fireEvent.click(container.querySelector('.fixed.inset-0'));
    expect(screen.queryByText('sam@example.com')).toBeNull();
  });

  it('confirms a log out, or says it failed', async () => {
    const success = vi.spyOn(toast, 'success');
    const error = vi.spyOn(toast, 'error');
    api.post.mockRejectedValueOnce(httpError(500));
    renderNavbar();

    fireEvent.click(screen.getByRole('button', { name: /Sam Lee/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
    await waitFor(() => expect(error).toHaveBeenCalledWith('Logout failed'));

    api.post.mockResolvedValueOnce({ data: { success: true } });
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }));
    await waitFor(() => expect(screen.getByTestId('path').textContent).toBe('/login'));
    expect(success).toHaveBeenCalledWith('Logged out');
  });

  it('falls back to a generic name and initial when the user has none', () => {
    useAuthStore.setState({ user: { email: 'x@example.com' } });
    renderNavbar();
    expect(screen.getByRole('button', { name: 'U User' })).toBeTruthy();
  });
});

describe('ThemeToggle', () => {
  it('switches between light and dark mode', () => {
    renderAt('/', [<Route key="h" path="/" element={<ThemeToggle />} />]);

    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }));

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('theme')).toBe('dark');
    fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('takes the colour field tone when asked', () => {
    renderAt('/', [<Route key="h" path="/" element={<ThemeToggle tone="field" />} />]);
    expect(screen.getByRole('button', { name: 'Switch to dark mode' }).className).toContain('text-on-field');
  });
});

describe('QR code and pages', () => {
  it('shows the QR code dialog with the short link, and closes it', () => {
    const onClose = vi.fn();
    render(<QRCodeModal isOpen onClose={onClose} url={link} />);
    expect(screen.getByRole('heading', { name: 'QR code' })).toBeTruthy();
    expect(screen.getByText(`${window.location.origin}/r/devfest`)).toBeTruthy();

    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('closes a dialog from a click on the backdrop, but not from inside it', () => {
    const onClose = vi.fn();
    render(<QRCodeModal isOpen onClose={onClose} url={link} />);

    fireEvent.click(screen.getByRole('dialog'));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('dialog').parentElement);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('jumps to the first and last page from the middle of many', () => {
    const onPageChange = vi.fn();
    render(<UrlPagination pagination={{ page: 5, pages: 9, total: 90, limit: 10 }} onPageChange={onPageChange} />);
    expect(screen.getAllByText('…')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: '1' }));
    fireEvent.click(screen.getByRole('button', { name: '9' }));
    fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
    expect(onPageChange.mock.calls).toEqual([[1], [9], [4]]);
  });

  it('shows which page of links is open', () => {
    render(<UrlPagination pagination={{ page: 2, pages: 3, total: 25, limit: 10 }} onPageChange={vi.fn()} />);
    expect(screen.getByText('11–20').closest('p').textContent).toBe('Showing 11–20 of 25 links');
    expect(screen.getByRole('button', { name: '2' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('button', { name: '1' }).getAttribute('aria-current')).toBeNull();
  });
});

describe('LinkList actions', () => {
  const renderList = (handlers, urls = [link]) =>
    renderAt('/dashboard', [
      <Route key="d" path="/dashboard" element={<LinkList urls={urls} onUpdated={vi.fn()} onQR={vi.fn()} onDelete={vi.fn()} onToggle={vi.fn()} {...handlers} />} />,
    ]);
  const menuItem = (name) => within(screen.getByRole('menu')).getByRole('menuitem', { name });
  const openMenu = () => fireEvent.click(screen.getByRole('button', { name: 'More actions for /r/devfest' }));

  it('copies the short link and shows it was copied, or says the copy failed', async () => {
    const success = vi.spyOn(toast, 'success');
    const error = vi.spyOn(toast, 'error');
    renderList({});
    const copy = screen.getByRole('button', { name: 'Copy /r/devfest' });

    stubClipboard(vi.fn().mockResolvedValue());
    fireEvent.click(copy);
    await waitFor(() => expect(success).toHaveBeenCalledWith('Copied to clipboard'));
    expect(copy.querySelector('svg').className.baseVal).toContain('text-ok');
    fireEvent.blur(copy);
    expect(copy.querySelector('svg').className.baseVal).not.toContain('text-ok');

    stubClipboard(vi.fn().mockRejectedValue(new Error('denied')));
    fireEvent.click(copy);
    await waitFor(() => expect(error).toHaveBeenCalledWith('Failed to copy'));
  });

  it('shows Updating… while a link is being turned off, then confirms it', async () => {
    const success = vi.spyOn(toast, 'success');
    let finish;
    renderList({ onToggle: () => new Promise((resolve) => { finish = resolve; }) });

    openMenu();
    fireEvent.click(menuItem('Turn off'));
    openMenu();
    expect(menuItem('Updating…').disabled).toBe(true);

    await act(async () => finish());
    expect(success).toHaveBeenCalledWith('Link turned off');
  });

  it('confirms turning a link back on, or says why it could not', async () => {
    const success = vi.spyOn(toast, 'success');
    const error = vi.spyOn(toast, 'error');
    const onToggle = vi.fn().mockResolvedValueOnce({}).mockRejectedValueOnce(httpError(500, 'Server down')).mockRejectedValueOnce(new Error('Network Error'));
    renderList({ onToggle }, [{ ...link, isActive: false }]);

    openMenu();
    fireEvent.click(menuItem('Turn on'));
    await waitFor(() => expect(success).toHaveBeenCalledWith('Link turned on'));

    openMenu();
    fireEvent.click(menuItem('Turn on'));
    await waitFor(() => expect(error).toHaveBeenCalledWith('Server down'));

    openMenu();
    fireEvent.click(menuItem('Turn on'));
    await waitFor(() => expect(error).toHaveBeenCalledWith('Toggle failed'));
  });

  it('asks in the row before deleting, shows Deleting…, then confirms', async () => {
    const success = vi.spyOn(toast, 'success');
    let finish;
    const onDelete = vi.fn(() => new Promise((resolve) => { finish = resolve; }));
    renderList({ onDelete });

    openMenu();
    fireEvent.click(menuItem('Delete'));
    const ask = screen.getByRole('alertdialog', { name: 'Delete /r/devfest' });
    expect(ask.textContent).toContain("and its click history? This can't be undone.");
    // The row's own actions step aside while it asks
    expect(screen.queryByRole('button', { name: 'Copy /r/devfest' })).toBeNull();

    fireEvent.click(within(ask).getByRole('button', { name: 'Keep it' }));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(onDelete).not.toHaveBeenCalled();

    openMenu();
    fireEvent.click(menuItem('Delete'));
    fireEvent.click(screen.getByRole('button', { name: 'Delete link' }));
    expect(onDelete).toHaveBeenCalledWith('l1');
    openMenu();
    expect(menuItem('Deleting…').disabled).toBe(true);

    await act(async () => finish());
    expect(success).toHaveBeenCalledWith('Link deleted');
  });

  it('says why a link could not be deleted', async () => {
    const error = vi.spyOn(toast, 'error');
    const onDelete = vi.fn().mockRejectedValueOnce(httpError(403, 'Read-only')).mockRejectedValueOnce(new Error('Network Error'));
    renderList({ onDelete });

    for (const message of ['Read-only', 'Delete failed']) {
      openMenu();
      fireEvent.click(menuItem('Delete'));
      fireEvent.click(screen.getByRole('button', { name: 'Delete link' }));
      await waitFor(() => expect(error).toHaveBeenCalledWith(message));
    }
  });

  it('closes the actions menu when the page scrolls or resizes', () => {
    renderList({});
    openMenu();
    fireEvent.scroll(window);
    expect(screen.queryByRole('menu')).toBeNull();

    openMenu();
    fireEvent(window, new Event('resize'));
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('opens the editor under the row from Edit, and closes it from Edit again', () => {
    renderList({});

    openMenu();
    fireEvent.click(menuItem('Edit'));
    expect(screen.getByRole('form', { name: 'Edit /r/devfest' })).toBeTruthy();

    openMenu();
    fireEvent.click(menuItem('Edit'));
    expect(screen.queryByRole('form', { name: 'Edit /r/devfest' })).toBeNull();
  });

  it('saves from the editor and closes it', async () => {
    const onUpdated = vi.fn().mockResolvedValue({});
    renderList({ onUpdated });

    openMenu();
    fireEvent.click(menuItem('Edit'));
    type('Click limit', '900');
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(onUpdated).toHaveBeenCalledWith('l1', expect.objectContaining({ maxClicks: 900 })));
    await waitFor(() => expect(screen.queryByRole('form', { name: 'Edit /r/devfest' })).toBeNull());
  });
});

describe('AnalyticsPage actions', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: ownUser, isAuthenticated: true, isLoading: false });
    api.get.mockResolvedValue({ data: { data: { url: link, stats: {}, charts: {}, recent: [] } } });
  });

  const renderAnalytics = () => renderAt('/analytics/l1', [<Route key="a" path="/analytics/:urlId" element={<AnalyticsPage />} />]);

  it('copies the short link, or says the copy failed', async () => {
    const success = vi.spyOn(toast, 'success');
    const error = vi.spyOn(toast, 'error');
    stubClipboard(vi.fn().mockResolvedValue());
    renderAnalytics();

    fireEvent.click(await screen.findByRole('button', { name: 'Copy short link' }));
    await waitFor(() => expect(success).toHaveBeenCalledWith('Copied to clipboard'));
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(`${window.location.origin}/r/devfest`);

    stubClipboard(vi.fn().mockRejectedValue(new Error('denied')));
    fireEvent.click(screen.getByRole('button', { name: 'Copy short link' }));
    await waitFor(() => expect(error).toHaveBeenCalledWith('Failed to copy'));
  });

  it('opens the QR code for the link', async () => {
    renderAnalytics();

    fireEvent.click(await screen.findByRole('button', { name: 'QR code' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText(`${window.location.origin}/r/devfest`)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('goes back to the links when the analytics fail to load', async () => {
    api.get.mockRejectedValue(new Error('Network Error'));
    renderAt('/analytics/l1', [
      <Route key="a" path="/analytics/:urlId" element={<AnalyticsPage />} />,
      <Route key="d" path="/dashboard" element={<p>Links page</p>} />,
    ]);

    expect(await screen.findByRole('heading', { name: 'Failed to load analytics' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back to links' }));
    expect(screen.getByTestId('path').textContent).toBe('/dashboard');
  });

  it('falls back to zeros for a link with no clicks', async () => {
    renderAnalytics();
    expect(await screen.findByText('The flow fills in after the first click.')).toBeTruthy();
    expect(screen.getAllByText('0', { selector: '.sr-only' })).toHaveLength(3);
    expect(screen.getByText('No clicks in these days yet')).toBeTruthy();
  });
});

describe('DashboardPage', () => {
  const page = (urls, pagination = { total: urls.length, page: 1, limit: 10, pages: 1 }) => ({ data: { urls, pagination } });

  beforeEach(() => {
    useAuthStore.setState({ user: ownUser, isAuthenticated: true, isLoading: false });
  });

  const renderDashboard = () => renderAt('/dashboard', [<Route key="d" path="/dashboard" element={<DashboardPage />} />]);

  it('creates a link, reloads the first page and flashes the new row', async () => {
    const created = { ...link, _id: 'new', shortCode: 'spring' };
    api.get.mockResolvedValueOnce(page([link])).mockResolvedValueOnce(page([created, link]));
    api.post.mockResolvedValue({ data: { data: created } });
    renderDashboard();
    await screen.findByText('/r/devfest');

    type('Destination URL', 'https://shop.example.com/spring');
    fireEvent.click(screen.getByRole('button', { name: 'Shorten' }));

    expect(await screen.findByText('/r/spring')).toBeTruthy();
    expect(api.post).toHaveBeenCalledWith('/api/urls', { originalUrl: 'https://shop.example.com/spring' });
    expect(api.get).toHaveBeenLastCalledWith('/api/urls', { params: { page: 1, limit: 10, search: '' } });
    expect(screen.getByText('/r/spring').closest('li').className).toContain('animate-flash');
  });

  it('searches, and pages through the results', async () => {
    api.get.mockResolvedValue(page([link], { total: 25, page: 1, limit: 10, pages: 3 }));
    renderDashboard();
    await screen.findByText('/r/devfest');
    expect(screen.getByRole('heading', { name: 'Your links 25' })).toBeTruthy();

    type('Search links', 'dev');
    expect(api.get).toHaveBeenLastCalledWith('/api/urls', { params: { page: 1, limit: 10, search: 'dev' } });

    fireEvent.click(await screen.findByRole('button', { name: 'Next' }));
    expect(api.get).toHaveBeenLastCalledWith('/api/urls', { params: { page: 2, limit: 10, search: 'dev' } });
  });

  it('keeps a row’s 14 days when an edit or a switch answers with the link alone, and leaves the other rows', async () => {
    const { clicksLast14Days, ...bare } = link;
    const other = { ...link, _id: 'l2', shortCode: 'other', clicksLast14Days: Array(14).fill(1) };
    api.get.mockResolvedValue(page([link, other]));
    api.patch.mockResolvedValue({ data: { data: { ...bare, isActive: false } } });
    renderDashboard();
    await screen.findByText('/r/devfest');

    fireEvent.click(screen.getByRole('button', { name: 'More actions for /r/devfest' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Turn off' }));

    expect(await screen.findByText('Off')).toBeTruthy();
    expect(api.patch).toHaveBeenCalledWith('/api/urls/l1/toggle');
    expect(screen.getByRole('img', { name: '42 clicks over 14 days' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'More actions for /r/devfest' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(api.patch).toHaveBeenCalledWith('/api/urls/l1', expect.objectContaining({ maxClicks: null })));
    expect(screen.getByRole('img', { name: '42 clicks over 14 days' })).toBeTruthy();
    expect(screen.getByRole('img', { name: '14 clicks over 14 days' })).toBeTruthy();
    expect(screen.getByText('/r/other')).toBeTruthy();
  });

  it('reloads the current page after a delete', async () => {
    api.get.mockResolvedValue(page([link]));
    api.delete.mockResolvedValue({ data: { success: true } });
    renderDashboard();
    await screen.findByText('/r/devfest');

    fireEvent.click(screen.getByRole('button', { name: 'More actions for /r/devfest' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete link' }));

    await waitFor(() => expect(api.delete).toHaveBeenCalledWith('/api/urls/l1'));
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
  });

  it('opens the QR code from a row', async () => {
    api.get.mockResolvedValue(page([link]));
    renderDashboard();
    await screen.findByText('/r/devfest');

    fireEvent.click(screen.getByRole('button', { name: 'More actions for /r/devfest' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'QR code' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
