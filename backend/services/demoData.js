import { formatDate } from '../utils/dates.js';
import { calculateTrainingLoad } from '../utils/trainingLoad.js';

const WEEKS = 26;
const NUTRITION_DAYS = 30;

export const DEMO_ATHLETE = { email: 'demo@athleteos.invalid', name: 'Sample Athlete' };
const OTHER_ATHLETES = [
  ['Sample Maya', 1.25], ['Sample Leo', 0.9], ['Sample Priya', 1.05], ['Sample Tom', 0.6], ['Sample Ana', 0.75],
];

// The same numbers every time, so screenshots and tests can rely on them.
const createRandom = (seed) => () => {
  seed = (seed * 48271) % 2147483647;
  return seed / 2147483647;
};

const addDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

const toDuration = (minutes) => {
  const seconds = Math.round(minutes * 60);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map((part) => String(part).padStart(2, '0'))
    .join(':');
};

// One week of training by weekday, Sunday first. `rate` is minutes per unit of distance.
const PLAN = {
  0: { sport: 'Running', type: 'Long Run', distance: 15, rate: 5.9, rpe: 6 },
  1: { sport: 'Strength Training', type: 'Full Body', minutes: 45, rpe: 6 },
  2: { sport: 'Running', type: 'Tempo', distance: 5, fixed: true, rate: 4.9, rpe: 8 },
  3: { sport: 'Swimming', type: 'Technique', distance: 1500, fixed: true, rate: 0.0235, rpe: 5 },
  4: { sport: 'Running', type: 'Base', distance: 10, fixed: true, rate: 5.45, rpe: 6 },
  6: { sport: 'Cycling', type: 'Endurance', distance: 40, rate: 2.2, rpe: 5 },
};

/** Six months that build for three weeks, ease for one, and slowly get faster. */
const buildWorkouts = (today, { seed, volume = 1, weeks = WEEKS }) => {
  const random = createRandom(seed);
  const workouts = [];
  for (let daysAgo = weeks * 7; daysAgo >= 0; daysAgo--) {
    const date = addDays(today, -daysAgo);
    const plan = PLAN[date.getDay()];
    const chance = random();
    const variation = 0.95 + random() * 0.1;
    if (!plan || (chance < 0.08 && daysAgo > 2)) continue;

    const week = weeks - Math.ceil(daysAgo / 7);
    const isEasyWeek = week % 4 === 3;
    const progress = week / weeks;
    const size = (0.75 + progress * 0.35) * (isEasyWeek ? 0.7 : 1) * variation * volume;
    const distance = plan.distance ? Math.round(plan.distance * (plan.fixed ? 1 : size) * 10) / 10 : null;
    const minutes = plan.minutes ? plan.minutes * size : distance * plan.rate * (1.08 - progress * 0.08) * variation;
    const rpe = Math.max(1, plan.rpe - (isEasyWeek ? 2 : 0));
    const duration = toDuration(minutes);
    workouts.push({
      date: formatDate(date), sport: plan.sport, type: plan.type, distance, duration, rpe,
      load_score: calculateTrainingLoad(plan.sport, distance, duration, rpe),
      notes: isEasyWeek ? 'Easier week to recover.' : '',
    });
  }
  return workouts;
};

const FOODS = {
  Breakfast: [['Oats with banana', 1, 'bowl', 390, 13, 68, 8], ['Eggs on toast', 1, 'plate', 420, 24, 34, 20]],
  Lunch: [['Rice and lentils', 1, 'plate', 610, 24, 104, 10], ['Chicken wrap', 1, 'wrap', 560, 38, 58, 18]],
  Dinner: [['Pasta with vegetables', 1, 'plate', 680, 23, 112, 15], ['Salmon and potatoes', 1, 'plate', 640, 42, 52, 27]],
  Snacks: [['Yogurt with berries', 1, 'cup', 180, 14, 22, 4], ['Peanut butter toast', 1, 'slice', 260, 9, 27, 13]],
};

const buildNutrition = (today) => {
  const random = createRandom(77);
  const meals = [];
  const hydration = [];
  // One day ahead as well, because it may already be tomorrow where the visitor is.
  for (let day = -NUTRITION_DAYS; day <= 1; day++) {
    const date = formatDate(addDays(today, day));
    for (const [meal, options] of Object.entries(FOODS)) {
      const [name, quantity, unit, calories, protein, carbs, fat] = options[random() < 0.5 ? 0 : 1];
      meals.push({ date, meal, item_id: `sample-${date}-${meal}`, name, quantity, unit, calories, protein, carbs, fat });
    }
    hydration.push({ date, quantity: 5 + Math.floor(random() * 4) });
  }
  return { meals, hydration };
};

export const buildDemoData = (today) => ({
  workouts: buildWorkouts(today, { seed: 2026 }),
  ...buildNutrition(today),
  races: [
    { name: 'Sample Spring 10K', date: formatDate(addDays(today, -63)), distance: 10, type: '10K', target_time: '00:52:00' },
    { name: 'Sample Lakeside Half', date: formatDate(addDays(today, 24)), distance: 21.1, type: 'Half Marathon', target_time: '01:55:00' },
    { name: 'Sample City Marathon', date: formatDate(addDays(today, 87)), distance: 42.2, type: 'Marathon', target_time: '04:10:00' },
  ],
  settings: {
    profile: { name: DEMO_ATHLETE.name, age: '32', weight: '68', height: '174', photo: '', restingHR: '54', maxHR: '188' },
    targets: {
      weeklyRunKm: 35, weeklyCycleKm: 45, weeklySwimM: 1500, weeklyStrength: 1,
      dailyCalories: 2200, dailyProtein: 110, dailyCarbs: 280, dailyFat: 70, dailyWater: 8,
    },
  },
  otherAthletes: OTHER_ATHLETES.map(([name, volume], i) => ({
    name,
    email: `demo-${i + 1}@athleteos.invalid`,
    workouts: buildWorkouts(today, { seed: 500 + i, volume, weeks: 8 }),
  })),
});
