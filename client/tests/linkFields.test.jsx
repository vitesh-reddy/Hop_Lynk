import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { toast } from 'react-hot-toast';
import { CreateBar } from '../src/components/urls/CreateBar.jsx';
import { EditLinkPanel } from '../src/components/urls/EditLinkPanel.jsx';
import { validateMaxClicks, validateLinkPassword } from '../src/utils/validators.js';
import { httpError } from './helpers.jsx';

const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

const protectedLink = {
  _id: 'l7',
  shortCode: 'launch',
  originalUrl: 'https://example.com/launch-preview',
  customAlias: 'launch',
  expiresAt: null,
  maxClicks: 50,
  isProtected: true,
};

const openLink = { ...protectedLink, _id: 'l8', maxClicks: null, isProtected: false };

describe('validateMaxClicks', () => {
  it('accepts an empty field, since the limit is optional', () => {
    expect(validateMaxClicks('')).toBe(true);
  });

  it('accepts whole numbers from 1 to 1,000,000,000', () => {
    expect(validateMaxClicks('1')).toBe(true);
    expect(validateMaxClicks('1000000000')).toBe(true);
  });

  it('rejects zero, fractions and text', () => {
    expect(validateMaxClicks('0')).toBe('Click limit must be a whole number, 1 or more');
    expect(validateMaxClicks('2.5')).toBe('Click limit must be a whole number, 1 or more');
    expect(validateMaxClicks('ten')).toBe('Click limit must be a whole number, 1 or more');
  });

  it('rejects a limit above 1,000,000,000', () => {
    expect(validateMaxClicks('1000000001')).toBe('Click limit cannot exceed 1,000,000,000');
  });
});

describe('validateLinkPassword', () => {
  it('accepts an empty field, since the password is optional', () => {
    expect(validateLinkPassword('')).toBe(true);
  });

  it('accepts 4 to 72 characters', () => {
    expect(validateLinkPassword('abcd')).toBe(true);
    expect(validateLinkPassword('x'.repeat(72))).toBe(true);
  });

  it('rejects fewer than 4 or more than 72 characters', () => {
    expect(validateLinkPassword('abc')).toBe('Link password must be 4 to 72 characters');
    expect(validateLinkPassword('x'.repeat(73))).toBe('Link password must be 4 to 72 characters');
  });
});

describe('CreateBar', () => {
  const renderBar = (onCreated, props = {}) => render(<CreateBar onCreated={onCreated} {...props} />);
  const options = () => screen.getByRole('button', { name: 'Alias, expiry, click limit and password' });
  const shorten = () => fireEvent.click(screen.getByRole('button', { name: 'Shorten' }));

  it('opens the options in place, and closes them again', () => {
    renderBar(vi.fn());
    expect(screen.queryByLabelText('Custom alias')).toBeNull();

    fireEvent.click(options());
    expect(options().getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByLabelText('Custom alias')).toBeTruthy();
    expect(screen.getByLabelText('Expiry date')).toBeTruthy();

    fireEvent.click(options());
    expect(screen.queryByLabelText('Custom alias')).toBeNull();
  });

  it('shows the short link the alias will make, or that the code will be random', () => {
    renderBar(vi.fn());
    expect(screen.getByText(/with 8 random characters/)).toBeTruthy();

    fireEvent.click(options());
    type('Custom alias', 'winter-coats');
    expect(screen.getByText('/r/winter-coats')).toBeTruthy();
    expect(screen.queryByText(/with 8 random characters/)).toBeNull();
  });

  it('sends every option, the click limit as a number, and confirms with the new code', async () => {
    const success = vi.spyOn(toast, 'success');
    const onCreated = vi.fn().mockResolvedValue({ shortCode: 'winter-coats' });
    renderBar(onCreated);

    type('Destination URL', 'https://shop.example.com/spring-sale');
    fireEvent.click(options());
    type('Custom alias', 'winter-coats');
    type('Expiry date', '2027-01-31T18:00');
    type('Click limit', '500');
    type('Password', 'open-sesame');
    shorten();

    await waitFor(() => expect(success).toHaveBeenCalledWith('/r/winter-coats is ready'));
    expect(onCreated.mock.calls[0][0]).toEqual({
      originalUrl: 'https://shop.example.com/spring-sale',
      customAlias: 'winter-coats',
      expiresAt: '2027-01-31T18:00',
      maxClicks: 500,
      password: 'open-sesame',
    });
    // The bar empties and folds its options away for the next link
    expect(screen.getByLabelText('Destination URL').value).toBe('');
    expect(screen.queryByLabelText('Custom alias')).toBeNull();
  });

  it('leaves the options out when they are empty', async () => {
    const onCreated = vi.fn().mockResolvedValue({ shortCode: 'Ab3dE6gH' });
    renderBar(onCreated);

    type('Destination URL', 'https://shop.example.com/spring-sale');
    shorten();

    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(onCreated.mock.calls[0][0]).toEqual({ originalUrl: 'https://shop.example.com/spring-sale' });
  });

  it('asks for a link, and blocks a click limit of 0 and a 3-character password', async () => {
    const onCreated = vi.fn();
    renderBar(onCreated);

    shorten();
    expect(await screen.findByText('URL is required')).toBeTruthy();
    expect(screen.getByLabelText('Destination URL').getAttribute('aria-invalid')).toBe('true');

    type('Destination URL', 'https://shop.example.com/spring-sale');
    fireEvent.click(options());
    type('Click limit', '0');
    type('Password', 'abc');
    shorten();

    expect(await screen.findByText('Click limit must be a whole number, 1 or more')).toBeTruthy();
    expect(screen.getByText('Link password must be 4 to 72 characters')).toBeTruthy();
    expect(onCreated).not.toHaveBeenCalled();
  });

  it('blocks an alias that is too short', async () => {
    const onCreated = vi.fn();
    renderBar(onCreated);

    type('Destination URL', 'https://shop.example.com/spring-sale');
    fireEvent.click(options());
    type('Custom alias', 'ab');
    shorten();

    expect(await screen.findByText('Alias must be at least 3 characters')).toBeTruthy();
    expect(onCreated).not.toHaveBeenCalled();
  });

  it('shows why a link could not be created', async () => {
    const error = vi.spyOn(toast, 'error');
    const onCreated = vi.fn().mockRejectedValueOnce(httpError(409, 'This alias is already taken.')).mockRejectedValueOnce(new Error('Network Error'));
    renderBar(onCreated);

    type('Destination URL', 'https://shop.example.com/spring-sale');
    shorten();
    await waitFor(() => expect(error).toHaveBeenCalledWith('This alias is already taken.'));

    shorten();
    await waitFor(() => expect(error).toHaveBeenCalledWith('Failed to create link'));
  });

  it('turns every control off, and says why, for a read-only account', () => {
    const { container } = renderBar(vi.fn(), { readOnly: true });
    expect(screen.getByLabelText('Destination URL').disabled).toBe(true);
    expect(screen.getByLabelText('Destination URL').placeholder).toBe('Read-only in the demo');
    expect(screen.getByRole('button', { name: 'Shorten' }).disabled).toBe(true);
    expect(options().disabled).toBe(true);
    expect(container.querySelector('form').title).toBe('The demo account is read-only');
  });
});

describe('EditLinkPanel', () => {
  const renderEdit = (url, onUpdated, onClose = vi.fn()) => render(<EditLinkPanel url={url} onClose={onClose} onUpdated={onUpdated} />);
  const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));

  it('fills in the current click limit and keeps the password when nothing changes', async () => {
    const onUpdated = vi.fn().mockResolvedValue({});
    const onClose = vi.fn();
    const success = vi.spyOn(toast, 'success');
    renderEdit(protectedLink, onUpdated, onClose);

    expect(screen.getByRole('form', { name: 'Edit /r/launch' })).toBeTruthy();
    expect(screen.getByLabelText('Click limit').value).toBe('50');
    save();

    await waitFor(() => expect(onUpdated).toHaveBeenCalled());
    const [id, payload] = onUpdated.mock.calls[0];
    expect(id).toBe('l7');
    expect(payload.maxClicks).toBe(50);
    expect(payload.password).toBeUndefined();
    expect(success).toHaveBeenCalledWith('Changes saved');
    expect(onClose).toHaveBeenCalled();
  });

  it('closes on Cancel without saving', () => {
    const onUpdated = vi.fn();
    const onClose = vi.fn();
    renderEdit(protectedLink, onUpdated, onClose);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalled();
    expect(onUpdated).not.toHaveBeenCalled();
  });

  it('sends null to clear the click limit, the expiry and the alias', async () => {
    const onUpdated = vi.fn().mockResolvedValue({});
    renderEdit({ ...protectedLink, expiresAt: '2027-01-02T10:00:00.000Z' }, onUpdated);

    type('Click limit', '');
    type('Expiry date', '');
    type('Custom alias', '');
    save();

    await waitFor(() => expect(onUpdated).toHaveBeenCalled());
    expect(onUpdated.mock.calls[0][1]).toMatchObject({ maxClicks: null, expiresAt: null, customAlias: null });
  });

  it('sends a new password as a string', async () => {
    const onUpdated = vi.fn().mockResolvedValue({});
    renderEdit(protectedLink, onUpdated);

    type('New password', 'new-secret');
    save();

    await waitFor(() => expect(onUpdated).toHaveBeenCalled());
    expect(onUpdated.mock.calls[0][1].password).toBe('new-secret');
  });

  it('sends null to remove the password, and turns off the new password field', async () => {
    const onUpdated = vi.fn().mockResolvedValue({});
    renderEdit(protectedLink, onUpdated);

    fireEvent.click(screen.getByLabelText('Remove the password'));
    await waitFor(() => expect(screen.getByLabelText('New password').disabled).toBe(true));
    save();

    await waitFor(() => expect(onUpdated).toHaveBeenCalled());
    expect(onUpdated.mock.calls[0][1].password).toBeNull();
  });

  it('offers no remove option on a link without a password', async () => {
    const onUpdated = vi.fn().mockResolvedValue({});
    renderEdit({ ...openLink, customAlias: null }, onUpdated);

    expect(screen.getByLabelText('Click limit').value).toBe('');
    expect(screen.getByLabelText('Custom alias').value).toBe('');
    expect(screen.getByText('Leave empty for no expiry')).toBeTruthy();
    expect(screen.queryByLabelText('Remove the password')).toBeNull();
    type('Password', 'open-sesame');
    save();

    await waitFor(() => expect(onUpdated).toHaveBeenCalled());
    expect(onUpdated.mock.calls[0][1]).toMatchObject({ maxClicks: null, password: 'open-sesame' });
  });

  it('blocks an empty destination, a fractional click limit and a 73-character password', async () => {
    const onUpdated = vi.fn();
    renderEdit(protectedLink, onUpdated);

    type('Destination URL', '');
    type('Click limit', '2.5');
    type('New password', 'x'.repeat(73));
    save();

    expect(await screen.findByText('Click limit must be a whole number, 1 or more')).toBeTruthy();
    expect(screen.getByText('URL is required')).toBeTruthy();
    expect(screen.getByText('Link password must be 4 to 72 characters')).toBeTruthy();
    expect(onUpdated).not.toHaveBeenCalled();
  });

  it('shows the current expiry, a bad alias and why a change was not saved', async () => {
    const error = vi.spyOn(toast, 'error');
    const onUpdated = vi.fn().mockRejectedValueOnce(httpError(409, 'Alias already taken.')).mockRejectedValueOnce(new Error('Network Error'));
    renderEdit({ ...openLink, expiresAt: '2027-01-02T10:00:00.000Z' }, onUpdated);

    expect(screen.getByText('Currently Jan 2, 2027')).toBeTruthy();
    type('Custom alias', 'a');
    save();
    expect(await screen.findByText('Alias must be at least 3 characters')).toBeTruthy();

    type('Custom alias', 'devfest');
    save();
    await waitFor(() => expect(error).toHaveBeenCalledWith('Alias already taken.'));

    save();
    await waitFor(() => expect(error).toHaveBeenCalledWith('Failed to update link'));
  });
});
