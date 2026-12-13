import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { toast } from 'react-hot-toast';
import { Toasts } from '../src/components/shared/Toasts.jsx';

// A dismissed toast leaves the page after its exit animation
const finishExit = () => act(() => vi.advanceTimersByTime(1100));

describe('Toasts', () => {
  beforeEach(() => {
    // jsdom has no matchMedia, which the toaster reads for reduced motion
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    vi.useFakeTimers();
    render(<Toasts />);
  });

  afterEach(() => {
    act(() => toast.remove());
    vi.useRealTimers();
  });

  it('shows a single toast with a dismiss button', () => {
    act(() => {
      toast.success('Signed in');
    });

    expect(screen.getByText('Signed in')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Dismiss' })).toHaveLength(1);
  });

  it('closes a toast from its dismiss button', () => {
    act(() => {
      toast.error('The demo is not available.');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    finishExit();

    expect(screen.queryByText('The demo is not available.')).toBeNull();
  });

  it('keeps only the newest toast when clicks repeat', () => {
    act(() => {
      toast.error('The demo is not available.');
      toast.error('The demo is not available.');
      toast.error('Login failed. Please try again.');
    });
    finishExit();

    expect(screen.queryByText('The demo is not available.')).toBeNull();
    expect(screen.getByText('Login failed. Please try again.')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Dismiss' })).toHaveLength(1);
  });
});
