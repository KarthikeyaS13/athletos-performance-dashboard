import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import LogWorkout from './LogWorkout';
import NutritionTracker from './NutritionTracker';
import { renderApp } from '../test/render';
import { api } from '../utils/api';

describe('Log Workout', () => {
  it('asks for swim distance in metres', async () => {
    renderApp(<LogWorkout />);
    expect(screen.getByLabelText('Distance (km)')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /swimming/i }));
    expect(screen.getByLabelText('Distance (m)')).toBeInTheDocument();
  });

  it('refuses a workout without a duration', async () => {
    const post = vi.spyOn(api, 'post');
    renderApp(<LogWorkout />);
    await userEvent.type(screen.getByLabelText('Distance (km)'), '5');
    await userEvent.click(screen.getByRole('button', { name: /save workout/i }));
    expect(await screen.findByText(/enter how long it took/i)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('keeps what was typed when saving fails, and confirms when it works', async () => {
    const post = vi.spyOn(api, 'post').mockRejectedValueOnce(new Error('Server is down'));
    vi.spyOn(api, 'get').mockResolvedValue({});
    renderApp(<LogWorkout />);
    await userEvent.type(screen.getByLabelText('Distance (km)'), '5');
    await userEvent.type(screen.getByLabelText('Minutes'), '25');
    await userEvent.click(screen.getByRole('button', { name: /save workout/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Server is down');
    expect(screen.getByLabelText('Distance (km)')).toHaveValue(5);

    post.mockResolvedValue({ id: 'w', date: '2026-12-01', sport: 'Running', distance: 5, duration: '00:25:00', loadScore: 50 });
    await userEvent.click(screen.getByRole('button', { name: /save workout/i }));
    expect(await screen.findByRole('status')).toHaveTextContent(/saved/i);
    expect(post.mock.calls.at(-1)[1]).toMatchObject({ sport: 'Running', distance: 5, duration: '00:25:00', rpe: 5 });
  });

  it('names every field, and connects a problem to the field it is about', async () => {
    renderApp(<LogWorkout />);
    for (const name of ['Date', 'Workout type', 'Distance (km)', 'Hours', 'Minutes', 'Seconds', 'Notes']) {
      expect(screen.getByLabelText(name)).toBeInTheDocument();
    }
    expect(screen.getByRole('slider', { name: /effort/i })).toHaveAttribute('aria-valuetext', '5 out of 10');
    expect(screen.getByRole('button', { name: 'Running' })).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(screen.getByRole('button', { name: /save workout/i }));
    await waitFor(() => expect(screen.getByLabelText('Distance (km)')).toBeInvalid());
    expect(screen.getByLabelText('Distance (km)')).toHaveAccessibleDescription(/enter a distance/i);
    expect(screen.getByRole('group', { name: 'Duration' })).toHaveAccessibleDescription(/how long/i);
  });

  it('keeps the other answers when the sport changes', async () => {
    renderApp(<LogWorkout />);
    await userEvent.type(screen.getByLabelText('Notes'), 'Felt good');
    await userEvent.click(screen.getByRole('button', { name: 'Cycling' }));
    expect(screen.getByLabelText('Notes')).toHaveValue('Felt good');
  });
});

describe('Nutrition', () => {
  it('asks for the numbers when a food is unknown', async () => {
    vi.spyOn(api, 'get').mockRejectedValue(new Error('down'));
    const post = vi.spyOn(api, 'post').mockImplementation((_, body) => Promise.resolve(body));
    renderApp(<NutritionTracker />);
    await userEvent.click(screen.getByRole('button', { name: 'Add food to breakfast' }));
    await userEvent.type(screen.getByLabelText('Food name'), 'mystery stew');
    await userEvent.selectOptions(screen.getByLabelText('Type'), 'cooked');
    await userEvent.click(screen.getByRole('button', { name: /^add food$/i }));

    expect(await screen.findByText(/couldn't find/i)).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('Calories (kcal)'), '420');
    await userEvent.click(screen.getByRole('button', { name: /^add food$/i }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post.mock.calls[0][1].item).toMatchObject({ name: 'mystery stew (cooked)', calories: 420, protein: 0 });
  });
});
