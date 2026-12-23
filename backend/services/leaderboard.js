import { query } from '../db.js';
import { durationToSeconds, formatDate } from '../utils/dates.js';
import { estimateWorkoutCalories } from '../utils/trainingLoad.js';
import { findRecords } from './personalRecords.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const round = (value) => Math.round(value * 10) / 10;
const sum = (items, pick) => items.reduce((total, item) => total + pick(item), 0);

const getLongestStreak = (workouts) => {
  const days = [...new Set(workouts.map((w) => Date.parse(formatDate(w.date)) / DAY_MS))].sort((a, b) => a - b);
  let longest = 0;
  let current = 0;
  days.forEach((day, i) => {
    current = day === days[i - 1] + 1 ? current + 1 : 1;
    longest = Math.max(longest, current);
  });
  return longest;
};

const getStats = (workouts, manualRecords) => {
  const runs = workouts.filter((w) => w.sport === 'Running');
  const rides = workouts.filter((w) => w.sport === 'Cycling');
  const runningKm = sum(runs, (w) => Number(w.distance));
  const cyclingKm = sum(rides, (w) => Number(w.distance));
  const streak = getLongestStreak(workouts);
  const records = new Set([...findRecords(workouts), ...manualRecords].map((r) => `${r.sport}|${r.event}`)).size;

  return {
    runningKm: round(runningKm),
    runningSessions: runs.length,
    cyclingKm: round(cyclingKm),
    cyclingRides: rides.length,
    totalCalories: sum(workouts, (w) => estimateWorkoutCalories(w.sport, w.duration, w.rpe)),
    streak,
    workoutHours: round(sum(workouts, (w) => durationToSeconds(w.duration)) / 3600),
    score: Math.round(runningKm * 2 + cyclingKm * 0.5 + streak * 15 + workouts.length * 10 + records * 20),
  };
};

const CATEGORIES = {
  overall: 'score',
  running: 'runningKm',
  cycling: 'cyclingKm',
  calories: 'totalCalories',
  consistency: 'streak',
  workoutTime: 'workoutHours',
};

/** Orders athletes by one total. Equal totals share a rank, and nobody is ranked for zero. */
const rankBy = (athletes, key) => {
  const sorted = athletes.filter((a) => a[key] > 0).sort((a, b) => b[key] - a[key] || a.athlete.localeCompare(b.athlete));
  return sorted.map((athlete) => ({ ...athlete, rank: sorted.findIndex((a) => a[key] === athlete[key]) + 1 }));
};

/** Real people and sample athletes never appear together. Only people who joined, and only what they logged here: Strava does not allow showing its data to others. */
export const getLeaderboard = async (viewerId) => {
  const joined = `SELECT id FROM users WHERE show_on_leaderboard AND status = 'Active' AND display_name IS NOT NULL
    AND is_demo = (SELECT is_demo FROM users WHERE id = $1)`;
  const [{ rows: users }, { rows: workouts }, { rows: records }] = await Promise.all([
    query(`SELECT id, display_name FROM users WHERE id IN (${joined})`, [viewerId]),
    query(
      `SELECT owner_id, sport, distance, duration, rpe, date FROM workouts
       WHERE strava_activity_id IS NULL AND owner_id IN (${joined}) ORDER BY date, created_at`,
      [viewerId]
    ),
    query(`SELECT owner_id, sport, event FROM prs WHERE source = 'manual' AND owner_id IN (${joined})`, [viewerId]),
  ]);

  const workoutsByOwner = Map.groupBy(workouts, (w) => w.owner_id);
  const recordsByOwner = Map.groupBy(records, (r) => r.owner_id);
  const athletes = users.map(({ id, display_name: athlete }) => ({
    athlete,
    isYou: id === viewerId,
    ...getStats(workoutsByOwner.get(id) ?? [], recordsByOwner.get(id) ?? []),
  }));

  return {
    participating: athletes.some((a) => a.isYou),
    rankings: Object.fromEntries(Object.entries(CATEGORIES).map(([category, key]) => [category, rankBy(athletes, key)])),
  };
};
