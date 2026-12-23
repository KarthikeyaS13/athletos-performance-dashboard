import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import PersonalRecords from './PersonalRecords';
import { renderApp } from '../test/render';
import { api } from '../utils/api';

const record = { value: '00:24:30', date: '2026-11-10', previousValue: '00:26:00' };

describe('Personal Records page', () => {
  it('says it is loading', () => {
    renderApp(<PersonalRecords />, { state: { prs: { loaded: false } } });
    expect(screen.getByRole('status')).toHaveTextContent(/loading/i);
  });

  it('explains how to earn a record when there are none', () => {
    renderApp(<PersonalRecords />, { state: { prs: { loaded: true } } });
    expect(screen.getByText(/no personal records yet/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /log a workout/i })).toHaveAttribute('href', '/log');
  });

  it('offers a retry after a failure, which then shows the records', async () => {
    vi.spyOn(api, 'get').mockResolvedValue({ Running: { '5K': record } });
    renderApp(<PersonalRecords />, { state: { prs: { error: 'Something went wrong' } } });
    expect(screen.getByRole('alert')).toHaveTextContent(/something went wrong/i);
    await userEvent.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByText('24:30')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps showing known records if a refresh fails', () => {
    renderApp(<PersonalRecords />, { state: { prs: { data: { Running: { '5K': record } }, error: 'Offline' } } });
    expect(screen.getByText('24:30')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toBeInTheDocument();
  });

  it('copes with a record that has no valid date', () => {
    renderApp(<PersonalRecords />, { state: { prs: { data: { Running: { '5K': { value: '00:24:30', date: '' } } } } } });
    expect(screen.getByText('24:30')).toBeInTheDocument();
  });
});
