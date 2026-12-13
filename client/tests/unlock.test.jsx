import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { Route } from 'react-router-dom';
import api from '../src/services/api.js';
import { UnlockPage } from '../src/pages/UnlockPage.jsx';
import { renderAt, httpError } from './helpers.jsx';

vi.mock('../src/services/api.js', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn(), defaults: { baseURL: '' } },
}));

const renderUnlock = () =>
  renderAt('/unlock/launch', [
    <Route key="unlock" path="/unlock/:shortCode" element={<UnlockPage />} />,
    <Route key="expired" path="/link-expired" element={<p>Expired page</p>} />,
    <Route key="missing" path="/link-not-found" element={<p>Not found page</p>} />,
  ]);

const submit = (password) => {
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: 'Open link' }));
};

describe('UnlockPage', () => {
  let location;

  beforeEach(() => {
    location = { assign: vi.fn() };
    vi.stubGlobal('location', location);
  });

  it('sends the visitor on to the destination for the right password', async () => {
    api.post.mockResolvedValue({ data: { success: true, data: { originalUrl: 'https://example.com/launch-preview' } } });
    renderUnlock();
    expect(screen.getByText('/r/launch')).toBeTruthy();

    submit('demo1234');

    await waitFor(() => expect(location.assign).toHaveBeenCalledWith('https://example.com/launch-preview'));
    expect(api.post).toHaveBeenCalledWith('/api/public/links/launch/unlock', { password: 'demo1234' }, { passwordCheck: true });
  });

  it('asks for a password before sending anything', async () => {
    renderUnlock();

    submit('');

    expect(await screen.findByText('Type the password to continue')).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it.each([
    [401, 'That password is wrong. Check it and try again.'],
    [429, 'Too many attempts for this link. Wait 15 minutes, then try again.'],
  ])('shows why the link stayed shut on a %i', async (status, message) => {
    api.post.mockRejectedValue(httpError(status, 'from the server'));
    renderUnlock();

    submit('guess');

    expect(await screen.findByText(message)).toBeTruthy();
    expect(screen.getByTestId('path').textContent).toBe('/unlock/launch');
    expect(location.assign).not.toHaveBeenCalled();
  });

  it.each([
    [410, '/link-expired'],
    [404, '/link-not-found'],
  ])('moves to the right page on a %i', async (status, path) => {
    api.post.mockRejectedValue(httpError(status));
    renderUnlock();

    submit('guess');

    await waitFor(() => expect(screen.getByTestId('path').textContent).toBe(path));
  });

  it('shows the server message for any other failure, or its own without one', async () => {
    api.post.mockRejectedValueOnce(httpError(500, 'Internal Server Error'));
    renderUnlock();
    submit('guess');
    expect(await screen.findByText('Internal Server Error')).toBeTruthy();

    api.post.mockRejectedValueOnce(new Error('Network Error'));
    submit('guess again');
    expect(await screen.findByText('The link could not be opened. Try again.')).toBeTruthy();
  });
});
