import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import api from '../src/services/api.js';
import { useAuthStore } from '../src/store/authStore.js';
import { LandingPage } from '../src/pages/LandingPage.jsx';
import { LoginPage } from '../src/pages/LoginPage.jsx';
import { DashboardPage } from '../src/pages/DashboardPage.jsx';
import { LinkList } from '../src/components/urls/LinkList.jsx';
import { renderAt, httpError, demoUser, ownUser } from './helpers.jsx';

vi.mock('../src/services/api.js', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn(), defaults: { baseURL: '' } },
}));

const link = {
  _id: 'l1',
  shortCode: 'devfest',
  originalUrl: 'https://events.example.org/devfest-2026/register',
  isActive: true,
  totalClicks: 760,
  createdAt: '2026-12-01T10:00:00.000Z',
};

const overview = { totalUrls: 8, activeLinks: 7, totalClicks: 3700, clicksLast7Days: 973, topReferrer: 'Instagram', topCountry: 'US', clicksByDay: [] };

const signIn = (user) => useAuthStore.setState({ user, isAuthenticated: Boolean(user), isLoading: false });

const openMenu = () => fireEvent.click(screen.getByRole('button', { name: 'More actions for /r/devfest' }));

// The landing page offers the demo in its hero and again at its foot
const demoButtons = () => screen.getAllByRole('button', { name: 'Try the demo' });

describe('Try the demo', () => {
  beforeEach(() => {
    signIn(null);
    api.get.mockResolvedValue({ data: { data: overview } });
  });

  it('signs in to the demo from the landing page and opens the dashboard', async () => {
    api.post.mockResolvedValue({ data: { success: true, data: demoUser } });
    renderAt('/', [<Route key="home" path="/" element={<LandingPage />} />]);

    expect(demoButtons()).toHaveLength(2);
    fireEvent.click(demoButtons()[0]);

    await waitFor(() => expect(screen.getByTestId('path').textContent).toBe('/dashboard'));
    expect(api.post).toHaveBeenCalledWith('/api/auth/demo');
    expect(useAuthStore.getState().user.isDemo).toBe(true);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('shows the server message and stays put when the demo is unavailable', async () => {
    api.post.mockRejectedValue(httpError(404, 'The demo is not available.'));
    const error = vi.spyOn(toast, 'error');
    renderAt('/login', [<Route key="login" path="/login" element={<LoginPage />} />]);

    fireEvent.click(screen.getByRole('button', { name: 'Try the demo' }));

    await waitFor(() => expect(error).toHaveBeenCalledWith('The demo is not available.'));
    expect(screen.getByTestId('path').textContent).toBe('/login');
    expect(screen.getByRole('button', { name: 'Try the demo' }).disabled).toBe(false);
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('falls back to its own message when the request gets no response', async () => {
    api.post.mockRejectedValue(new Error('Network Error'));
    const error = vi.spyOn(toast, 'error');
    renderAt('/', [<Route key="home" path="/" element={<LandingPage />} />]);

    fireEvent.click(demoButtons()[1]);

    await waitFor(() => expect(error).toHaveBeenCalledWith('The demo could not start. Try again.'));
  });

  it('offers the dashboard instead of the demo to someone signed in', async () => {
    signIn(ownUser);
    renderAt('/', [<Route key="home" path="/" element={<LandingPage />} />]);

    expect(screen.getByRole('link', { name: 'Open dashboard' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Try the demo' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Sign in' })).toBeNull();
    await screen.findByText('3,700');
  });
});

describe('read-only demo account', () => {
  beforeEach(() => {
    api.get.mockResolvedValue({ data: { urls: [link], pagination: { total: 1, page: 1, limit: 10, pages: 1 } } });
  });

  it('shows the read-only notice and turns the create bar off for the demo user', async () => {
    signIn(demoUser);
    renderAt('/dashboard', [<Route key="d" path="/dashboard" element={<DashboardPage />} />]);

    await screen.findByText('/r/devfest');
    expect(screen.getByText(/This is the demo account, so it's read-only/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Shorten' }).disabled).toBe(true);
    expect(screen.getByLabelText('Destination URL').disabled).toBe(true);
  });

  it('shows no notice and turns the create bar on for anyone else', async () => {
    signIn(ownUser);
    renderAt('/dashboard', [<Route key="d" path="/dashboard" element={<DashboardPage />} />]);

    await screen.findByText('/r/devfest');
    expect(screen.queryByText(/read-only/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Shorten' }).disabled).toBe(false);
  });

  it('turns off edit, switching and delete for a read-only list, and keeps the QR code', () => {
    const onQR = vi.fn();
    renderAt('/dashboard', [
      <Route key="d" path="/dashboard" element={<LinkList urls={[link]} onUpdated={vi.fn()} onDelete={vi.fn()} onToggle={vi.fn()} onQR={onQR} readOnly />} />,
    ]);

    openMenu();
    const menu = within(screen.getByRole('menu'));
    expect(menu.getByRole('menuitem', { name: 'Edit' }).disabled).toBe(true);
    expect(menu.getByRole('menuitem', { name: 'Turn off' }).disabled).toBe(true);
    expect(menu.getByRole('menuitem', { name: 'Delete' }).disabled).toBe(true);
    expect(menu.getByRole('menuitem', { name: 'Delete' }).title).toBe('The demo account is read-only');

    fireEvent.click(menu.getByRole('menuitem', { name: 'QR code' }));
    expect(onQR).toHaveBeenCalledWith(link);
  });

  it('turns every action on when the list is not read-only', () => {
    renderAt('/dashboard', [
      <Route key="d" path="/dashboard" element={<LinkList urls={[link]} onUpdated={vi.fn()} onDelete={vi.fn()} onToggle={vi.fn()} onQR={vi.fn()} />} />,
    ]);

    openMenu();
    const menu = within(screen.getByRole('menu'));
    expect(menu.getByRole('menuitem', { name: 'Turn off' }).disabled).toBe(false);
    expect(menu.getByRole('menuitem', { name: 'Delete' }).disabled).toBe(false);
    expect(menu.getByRole('menuitem', { name: 'Edit' }).title).toBe('');
  });
});
