import { differenceInCalendarDays, parseISO, subDays } from 'date-fns';
import { FATIGUE_DAYS, FITNESS_DAYS, calculateATL, calculateCTL, inLastDays, toDay } from './calculations';

// Fixed rules, not AI. Each insight carries the numbers it used, how it used them, how far to trust it and what it cannot know.

const HARD_EFFORT = 7;
const ENOUGH_FOR_EFFORT = 8;
const ENOUGH_FOR_MEDIUM = 12;

const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/**
 * Why there is nothing honest to say yet, or null when there is.
 * Strava does not allow its data to be used for insights, and leaving imports out would make a hard week look
 * like rest, so there are none while any import falls in the four weeks being compared.
 */
export const whyNoInsights = (workouts, today) => {
  const recent = inLastDays(workouts, today, FITNESS_DAYS);
  if (recent.some((w) => w.stravaActivityId)) return 'strava';
  const fourWeeksAgo = toDay(subDays(today, FITNESS_DAYS - 1));
  return recent.length && workouts.some((w) => w.date <= fourWeeksAgo) ? null : 'history';
};

/**
 * Recovery from 0 to 10. Starts at 10, falls as the last week outpaces the usual load, and
 * gains half a point per rest day in the last three. Returns null without enough to compare.
 */
export const getRecovery = (workouts, today) => {
  if (whyNoInsights(workouts, today)) return null;
  const overload = Math.max(0, calculateATL(workouts, today) - calculateCTL(workouts, today));
  const activeDays = new Set(inLastDays(workouts, today, 3).map((w) => w.date)).size;
  return Math.max(0, Math.min(10, 10 - overload * 0.1 + (3 - activeDays) * 0.5));
};

const byAmount = (total) => ({
  level: total >= ENOUGH_FOR_MEDIUM ? 'Medium' : 'Low',
  reason: `Based on ${count(total, 'workout')} in ${FITNESS_DAYS} days. Load depends on how hard you said each one felt.`,
});

const loadInsight = (workouts, recent, today) => {
  const week = calculateATL(workouts, today);
  const usual = calculateCTL(workouts, today);
  const change = Math.round((week / usual - 1) * 100);
  const finding =
    change >= 30 ? `You trained ${change}% more than usual this week. An easier day is worth considering.`
      : change <= -30 ? `You trained ${-change}% less than usual this week. That is normal in a rest week.`
        : 'This week is close to your usual training.';
  return {
    id: 'load',
    title: 'Training load',
    finding,
    evidence: [
      { label: `Last ${FATIGUE_DAYS} days`, value: `${Math.round(week)} load a day` },
      { label: `Last ${FITNESS_DAYS} days`, value: `${Math.round(usual)} load a day` },
      { label: 'Recovery', value: `${getRecovery(workouts, today).toFixed(1)} out of 10` },
    ],
    method: 'Compares your average daily load over 7 days with 28 days. Recovery starts at 10, loses 0.1 for each point the week is above usual, and gains 0.5 for each rest day in the last three, up to 10.',
    confidence: byAmount(recent.length),
    limits: 'It does not know about sleep, illness, soreness, stress or heart rate, and it is not medical advice.',
  };
};

const restInsight = (recent, today) => {
  const days = [...new Set(recent.map((w) => w.date))].sort().reverse();
  const sinceLast = differenceInCalendarDays(today, parseISO(days[0]));
  let streak = 1;
  while (days[streak] === toDay(subDays(parseISO(days[0]), streak))) streak += 1;
  const training = sinceLast <= 1;
  return {
    id: 'rest',
    title: 'Rest days',
    finding: !training ? `It has been ${count(sinceLast, 'day')} since your last workout.`
      : streak >= 5 ? `You trained ${streak} days in a row. A rest day is worth considering.`
        : streak === 1 ? 'You rested the day before your last workout.' : `You trained ${streak} days in a row.`,
    evidence: [
      { label: 'Last workout', value: sinceLast === 0 ? 'Today' : `${count(sinceLast, 'day')} ago` },
      { label: `Rest days in the last ${FITNESS_DAYS}`, value: String(FITNESS_DAYS - days.length) },
    ],
    method: 'Counts the days with at least one workout, back from the latest one. It suggests rest from five in a row.',
    confidence: { level: 'High', reason: `A plain count of ${count(days.length, 'training day')}.` },
    limits: 'A day counts as rest if nothing was logged, even if you trained. The five-day mark is a common habit, not a limit that suits everyone.',
  };
};

const effortInsight = (recent) => {
  const hard = recent.filter((w) => w.rpe >= HARD_EFFORT).length;
  const share = Math.round((hard / recent.length) * 100);
  return {
    id: 'effort',
    title: 'Easy and hard sessions',
    finding: `${hard} of your last ${recent.length} workouts were hard. ${share > 33
      ? 'Endurance plans often keep most sessions easy.'
      : 'Most were easy or moderate, which is how many endurance plans are built.'}`,
    evidence: [
      { label: `Effort ${HARD_EFFORT} or more`, value: count(hard, 'workout') },
      { label: `Effort below ${HARD_EFFORT}`, value: count(recent.length - hard, 'workout') },
      { label: 'Share that was hard', value: `${share}%` },
    ],
    method: `Counts workouts from the last ${FITNESS_DAYS} days by the effort you gave them. It points out when more than a third were hard.`,
    confidence: byAmount(recent.length),
    limits: 'It counts sessions, not minutes, so a short hard session weighs as much as a long easy one. The right mix depends on your goal.',
  };
};

export const getInsights = (workouts, today) => {
  if (whyNoInsights(workouts, today)) return [];
  const recent = inLastDays(workouts, today, FITNESS_DAYS);
  return [
    loadInsight(workouts, recent, today),
    restInsight(recent, today),
    ...(recent.length >= ENOUGH_FOR_EFFORT ? [effortInsight(recent)] : []),
  ];
};
