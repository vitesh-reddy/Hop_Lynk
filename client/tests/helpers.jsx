import { vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter, Routes, useLocation } from 'react-router-dom';
import { ThemeProvider } from '../src/context/ThemeContext';

// Prints the current path, so a test can check where a page sent the visitor
const CurrentPath = () => <p data-testid="path">{useLocation().pathname}</p>;

/**
 * Renders the given routes at `path`, inside the providers App.jsx uses.
 */
export const renderAt = (path, routes) =>
  render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>{routes}</Routes>
        <CurrentPath />
      </MemoryRouter>
    </ThemeProvider>
  );

/**
 * An axios-style error carrying a response status and, optionally, a message.
 */
export const httpError = (status, message) =>
  Object.assign(new Error(`Request failed with status ${status}`), {
    response: { status, data: message ? { success: false, message } : {} },
  });

export const demoUser = { _id: 'u1', name: 'Alex Morgan', email: 'demo@hoplynk.app', isDemo: true, createdAt: '2026-11-02T10:00:00.000Z' };
export const ownUser = { _id: 'u2', name: 'Sam Lee', email: 'sam@example.com', isDemo: false, createdAt: '2026-10-05T10:00:00.000Z' };

/**
 * Gives every element the same measured size, since jsdom lays nothing out.
 * Call the returned function to put the real measuring back.
 */
export const stubBox = (width, height) => {
  const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ width, height, top: 0, left: 0, right: width, bottom: height, x: 0, y: 0 });
  return () => spy.mockRestore();
};
