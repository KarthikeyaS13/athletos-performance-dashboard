import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { subDays } from 'date-fns';
import Dashboard from './Dashboard';
import { renderApp } from '../test/render';
import { toDay } from '../utils/calculations';

const card = (name) => screen.getByRole('group', { name });

describe('Dashboard for a new account', () => {
  it('shows no number the athlete did not earn', () => {
    const { container } = renderApp(<Dashboard />);
    for (const fake of ['12%', '80km', 'Balanced', '22:30', '3:20:00', '23:15', '10.0', 'New PR', 'NaN']) {
      expect(container).not.toHaveTextContent(fake);
    }
    expect(card('Recovery')).toHaveTextContent(/4 weeks of workouts/i);
  });

  it('points to what to do next', () => {
    renderApp(<Dashboard />);
    expect(screen.getByRole('link', { name: /log your first workout/i })).toHaveAttribute('href', '/log');
    expect(screen.getByRole('link', { name: /add a race/i })).toHaveAttribute('href', '/races');
  });
});

describe('Dashboard with data', () => {
  const ago = (days) => toDay(subDays(new Date(), days));

  it('uses real records, targets and changes', () => {
    renderApp(<Dashboard />, {
      state: {
        workouts: { data: [
          { id: '1', date: ago(0), sport: 'Running', distance: 14, loadScore: 140 },
          { id: '2', date: ago(8), sport: 'Running', distance: 10, loadScore: 100 },
        ] },
        settings: { targets: { weeklyRunKm: 40, weeklyCycleKm: 100, dailyCalories: 2200 } },
        prs: { data: { Running: { '10K': { value: '00:48:10', date: '2026-05-01' } } } },
      },
    });
    expect(card('Training load')).toHaveTextContent('+40%');
    expect(card('Weekly distance')).toHaveTextContent('14 km');
    expect(card('Weekly distance')).toHaveTextContent('140 km target');
    expect(card('Nutrition')).toHaveTextContent('2200 kcal target');
    expect(within(screen.getByRole('region', { name: 'Hall of Fame' })).getByText('48:10')).toBeInTheDocument();
  });

  it('counts down to upcoming races only', () => {
    renderApp(<Dashboard />, {
      state: { races: { data: [
        { id: 'a', name: 'Old Race', date: ago(30), distance: 10, targetTime: '00:45:00' },
        { id: 'b', name: 'Next Race', date: ago(-9), distance: 21.1, targetTime: '01:45:00' },
      ] } },
    });
    expect(screen.queryByText('Old Race')).not.toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'Race Clock' })).getByText('9')).toBeInTheDocument();
  });
});
