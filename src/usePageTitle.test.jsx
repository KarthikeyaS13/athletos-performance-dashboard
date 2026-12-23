import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it } from 'vitest';
import { usePageTitle } from './usePageTitle';

const Page = ({ signedIn }) => { usePageTitle(signedIn); return null; };
const titleAt = (path, signedIn = true) => {
  render(<MemoryRouter initialEntries={[path]}><Page signedIn={signedIn} /></MemoryRouter>);
  return document.title;
};

it('names the current page in the browser tab', () => {
  expect(titleAt('/history')).toBe('Training History | AthleteOS');
  expect(titleAt('/')).toBe('Dashboard | AthleteOS');
  expect(titleAt('/reset-password', false)).toBe('Reset password | AthleteOS');
  expect(titleAt('/history', false)).toBe('Sign in | AthleteOS');
  expect(titleAt('/', false)).toBe('Training, nutrition and race planning | AthleteOS');
});
