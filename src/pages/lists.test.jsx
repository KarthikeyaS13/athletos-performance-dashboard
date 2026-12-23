import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { subDays } from 'date-fns';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import NutritionTracker from './NutritionTracker';
import RacePlanner from './RacePlanner';
import Settings from './Settings';
import TrainingHistory from './TrainingHistory';
import WeeklyReport from './WeeklyReport';
import Analytics from './Analytics';
import Dashboard from './Dashboard';
import { renderApp } from '../test/render';
import { api } from '../utils/api';
import { toDay } from '../utils/calculations';

const today = toDay(new Date());
const run = { id: 'w1', date: '2026-12-01', sport: 'Running', type: 'Base', distance: 5, duration: '00:25:00', rpe: 5, loadScore: 50, notes: '' };
const race = { id: 'r1', name: 'City 10K', date: '2099-03-01', type: '10K', distance: 10, targetTime: '0:45:00' };
const rice = { id: 'f1', name: 'Rice', quantity: 100, unit: 'g', calories: 130, protein: 3, carbs: 28, fat: 0 };
const meals = (extra) => ({ [today]: { Breakfast: [], Lunch: [rice], Dinner: [], Snacks: [], hydration: 2, ...extra } });

describe.each([
  ['Dashboard', Dashboard, 'workouts'], ['Training History', TrainingHistory, 'workouts'], ['Analytics', Analytics, 'workouts'],
  ['Weekly Report', WeeklyReport, 'workouts'], ['Race Planner', RacePlanner, 'races'], ['Nutrition', NutritionTracker, 'nutrition'],
])('%s before its data arrives', (_, Page, slice) => {
  it('says it is loading instead of showing an empty page', () => {
    renderApp(<Page />, { state: { [slice]: { loaded: false } } });
    expect(screen.getByRole('status')).toHaveTextContent(/loading/i);
  });

  it('explains a failure and can try again', async () => {
    const get = vi.spyOn(api, 'get').mockResolvedValue(slice === 'nutrition' ? {} : []);
    renderApp(<Page />, { state: { [slice]: { loaded: false, error: 'Server is down' } } });
    expect(screen.getByRole('alert')).toHaveTextContent('Server is down');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(get).toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });
});

describe('with nothing saved yet', () => {
  it.each([
    ['Training History', TrainingHistory, 'workouts'], ['Analytics', Analytics, 'workouts'], ['Weekly Report', WeeklyReport, 'workouts'],
  ])('%s says so and offers to log a workout', (_, Page, slice) => {
    renderApp(<Page />, { state: { [slice]: { loaded: true } } });
    expect(screen.getByRole('link', { name: /log a workout/i })).toHaveAttribute('href', '/log');
    expect(screen.queryByRole('button', { name: /export/i })).not.toBeInTheDocument();
  });

  it('Race Planner offers to add the first race', async () => {
    renderApp(<RacePlanner />, { state: { races: { loaded: true } } });
    await userEvent.click(screen.getByRole('button', { name: 'Add your first race' }));
    expect(screen.getByRole('dialog', { name: 'Add a race' })).toBeInTheDocument();
  });
});

describe('Training History', () => {
  const show = (workouts = [run]) => renderApp(<TrainingHistory />, { state: { workouts: { loaded: true, data: workouts } } });

  it('asks before deleting, and says when deleting failed', async () => {
    const remove = vi.spyOn(api, 'delete').mockRejectedValueOnce(new Error('Server is down'));
    vi.spyOn(api, 'get').mockResolvedValue({});
    show();
    await userEvent.click(screen.getByRole('button', { name: 'Delete Running, Dec 1, 2026' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete this workout?' });
    expect(remove).not.toHaveBeenCalled();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Server is down');

    remove.mockResolvedValue('ok');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText(/no workouts yet/i)).toBeInTheDocument();
  });

  it('keeps the edit window open when saving fails', async () => {
    vi.spyOn(api, 'put').mockRejectedValue(new Error('Server is down'));
    show();
    await userEvent.click(screen.getByRole('button', { name: 'Edit Running, Dec 1, 2026' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit workout' });
    expect(within(dialog).getByLabelText('Minutes')).toHaveValue(25);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Server is down');
  });

  it('sorts from the keyboard and says how the table is sorted', async () => {
    show([run, { ...run, id: 'w2', date: '2026-12-02', loadScore: 90 }]);
    const header = () => screen.getByRole('columnheader', { name: 'Load' });
    within(header()).getByRole('button').focus();
    await userEvent.keyboard('{Enter}');
    expect(header()).toHaveAttribute('aria-sort', 'descending');
  });

  it('links imported workouts back to Strava', () => {
    show([{ ...run, stravaActivityId: '42' }]);
    expect(screen.getByRole('link', { name: /view on strava/i })).toHaveAttribute('href', 'https://www.strava.com/activities/42');
  });
});

describe('Race Planner', () => {
  it('saves a race with its target time, and names its buttons', async () => {
    const post = vi.spyOn(api, 'post').mockResolvedValue({ ...race, id: 'r2', name: 'Harbour Half' });
    renderApp(<RacePlanner />, { state: { races: { loaded: true, data: [race] } } });
    expect(screen.getByRole('button', { name: 'Edit City 10K' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete City 10K' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Add race' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Add a race' }));
    await userEvent.type(dialog.getByLabelText('Race name'), 'Harbour Half');
    await userEvent.type(dialog.getByLabelText('Date'), '2099-05-01');
    await userEvent.type(dialog.getByLabelText('Distance (km)'), '21.1');
    await userEvent.type(dialog.getByLabelText('Hours'), '1');
    await userEvent.type(dialog.getByLabelText('Minutes'), '45');
    await userEvent.click(dialog.getByRole('button', { name: 'Add race' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(post.mock.calls[0][1]).toMatchObject({ name: 'Harbour Half', date: '2099-05-01', distance: 21.1, targetTime: '01:45:00' });
  });

  it('marks the nearest upcoming race, even after past ones', () => {
    renderApp(<RacePlanner />, { state: { races: { loaded: true, data: [{ ...race, id: 'old', name: 'Old race', date: '2020-01-01' }, race] } } });
    expect(within(screen.getByRole('listitem', { name: 'City 10K' })).getByText('Next up')).toBeInTheDocument();
    expect(within(screen.getByRole('listitem', { name: 'Old race' })).getByText('Past')).toBeInTheDocument();
  });
});

describe('Nutrition', () => {
  const show = () => renderApp(<NutritionTracker />, { state: { nutrition: { loaded: true, data: meals() } } });

  it('counts water up and down with named buttons', async () => {
    const put = vi.spyOn(api, 'put').mockImplementation((_, body) => Promise.resolve(body));
    show();
    await userEvent.click(screen.getByRole('button', { name: 'Remove a glass' }));
    expect(put.mock.calls[0][1]).toEqual({ date: today, quantity: 1 });
    expect(await screen.findByText(/1 of 8 glasses/)).toBeInTheDocument();
  });

  it('says when a food could not be removed', async () => {
    vi.spyOn(api, 'delete').mockRejectedValue(new Error('Server is down'));
    show();
    await userEvent.click(screen.getByRole('button', { name: 'Remove Rice' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Server is down');
    expect(screen.getByText('Rice')).toBeInTheDocument();
  });
});

describe('Settings', () => {
  const show = (state) => renderApp(<Settings />, { state });
  beforeEach(() => {
    vi.spyOn(api, 'get').mockRejectedValue(new Error('not needed here'));
  });

  it('names every field and says when saving failed', async () => {
    vi.spyOn(api, 'put').mockRejectedValue(new Error('Server is down'));
    show();
    for (const name of ['Name', 'Age', 'Weight (kg)', 'Max heart rate (bpm)', 'Running a week (km)', 'Energy a day (kcal)', 'Water a day (glasses)']) {
      expect(screen.getByLabelText(name)).toBeInTheDocument();
    }
    await userEvent.click(screen.getByRole('button', { name: 'Save targets' }));
    expect(await screen.findByText('Server is down')).toHaveAttribute('role', 'alert');
  });

  it('never offers to save over settings it could not load', () => {
    show({ settings: { loaded: false, error: 'Server is down' } });
    expect(screen.queryByRole('button', { name: 'Save targets' })).not.toBeInTheDocument();
  });
});

describe('insights', () => {
  const workouts = Array.from({ length: 20 }, (_, i) => ({ ...run, id: `w${i}`, date: toDay(subDays(new Date(), i * 2)) }));

  it('shows the data, confidence and limits beside each insight', () => {
    renderApp(<Analytics />, { state: { workouts: { data: workouts } } });
    const section = within(screen.getByRole('region', { name: 'Insights' }));
    expect(section.getByText(/not by AI/)).toBeInTheDocument();
    expect(section.getAllByText(/confidence\.$/)).toHaveLength(3);
    expect(section.getAllByText(/how it works and what it misses/i)).toHaveLength(3);
    expect(section.getByText(/not medical advice/)).toBeInTheDocument();
  });

  it('explains why there are none when some workouts came from Strava', () => {
    renderApp(<><Analytics /><Dashboard /></>, { state: { workouts: { data: [{ ...workouts[0], stravaActivityId: '1' }, ...workouts.slice(1)] } } });
    expect(within(screen.getByRole('region', { name: 'Insights' })).getByText(/came from Strava/)).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Recovery' })).toHaveTextContent(/Strava/);
  });
});
