import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import api from '../src/services/api.js';
import { useAuthStore } from '../src/store/authStore.js';
import { ProtectedRoute } from '../src/components/shared/ProtectedRoute.jsx';
import { ProfilePage } from '../src/pages/ProfilePage.jsx';
import { renderAt, httpError, demoUser, ownUser } from './helpers.jsx';

vi.mock('../src/services/api.js', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn(), defaults: { baseURL: '' } },
}));

// The same route App.jsx declares, plus the pages a deleted account can end up on
const renderProfile = () =>
  renderAt('/profile', [
    <Route key="profile" path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />,
    <Route key="home" path="/" element={<p>Landing page</p>} />,
    <Route key="login" path="/login" element={<p>Login page</p>} />,
  ]);

const deleteWith = (password) => {
  fireEvent.change(screen.getByLabelText('Your password'), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));
};

describe('ProfilePage', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: ownUser, isAuthenticated: true, isLoading: false });
  });

  it('shows the name, email and join date', () => {
    renderProfile();

    expect(screen.getByRole('heading', { name: 'Profile' })).toBeTruthy();
    expect(screen.getAllByText('Sam Lee').length).toBeGreaterThan(0);
    expect(screen.getAllByText('sam@example.com').length).toBeGreaterThan(0);
    expect(screen.getByText('Oct 5, 2026')).toBeTruthy();
  });

  it('deletes the account with the password, signs out and goes to the landing page', async () => {
    api.delete.mockResolvedValue({ data: { success: true, message: 'Account deleted' } });
    const success = vi.spyOn(toast, 'success');
    renderProfile();

    deleteWith('correct-horse-battery');

    await waitFor(() => expect(screen.getByTestId('path').textContent).toBe('/'));
    expect(api.delete).toHaveBeenCalledWith('/api/auth/me', { data: { password: 'correct-horse-battery' }, passwordCheck: true });
    expect(success).toHaveBeenCalledWith('Account deleted');
    expect(useAuthStore.getState().user).toBeNull();
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
  });

  it('says the password is wrong on a 401 and keeps the session', async () => {
    api.delete.mockRejectedValue(httpError(401, 'Password is incorrect'));
    renderProfile();

    deleteWith('guess');

    expect(await screen.findByText('That password is wrong')).toBeTruthy();
    expect(screen.getByTestId('path').textContent).toBe('/profile');
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('shows the server message for any other failure, or its own without one', async () => {
    const error = vi.spyOn(toast, 'error');
    api.delete.mockRejectedValueOnce(httpError(500, 'Internal Server Error'));
    renderProfile();

    deleteWith('correct-horse-battery');
    await waitFor(() => expect(error).toHaveBeenCalledWith('Internal Server Error'));

    api.delete.mockRejectedValueOnce(new Error('Network Error'));
    fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));
    await waitFor(() => expect(error).toHaveBeenCalledWith('Failed to delete the account'));
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it('asks for the password before sending anything', async () => {
    renderProfile();

    deleteWith('');

    expect(await screen.findByText('Type your password to delete the account')).toBeTruthy();
    expect(api.delete).not.toHaveBeenCalled();
  });

  it('hides the delete section from the demo user, and says why with a way to an own account', () => {
    useAuthStore.setState({ user: demoUser });
    renderProfile();

    expect(screen.getAllByText('Alex Morgan').length).toBeGreaterThan(0);
    expect(screen.queryByRole('heading', { name: 'Delete account' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'A shared account' })).toBeTruthy();
    expect(screen.getByText('The shared demo, read-only')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Create account' }).getAttribute('href')).toBe('/signup');
  });

  it('falls back to a U for a user without a name', () => {
    useAuthStore.setState({ user: { ...ownUser, name: '' } });
    const { container } = renderProfile();
    expect(container.querySelector('header span[aria-hidden="true"]').textContent).toBe('U');
  });

  it('calls an own account by what it is', () => {
    renderProfile();
    expect(screen.getByText('Your own')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'A shared account' })).toBeNull();
  });
});
