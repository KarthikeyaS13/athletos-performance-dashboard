import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { ThemeToggle } from './ThemeToggle';
import { renderApp } from '../../test/render';

it('switches the theme and remembers it', async () => {
  renderApp(<ThemeToggle />, { state: { ui: { sidebarOpen: true, theme: 'dark', activeToasts: [] } } });
  await userEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
  expect(document.documentElement).not.toHaveClass('dark');
  expect(localStorage.getItem('athleteos_theme')).toBe('light');
  await userEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
  expect(document.documentElement).toHaveClass('dark');
});
