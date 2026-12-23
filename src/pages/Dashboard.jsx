import { useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { differenceInCalendarDays, format, parseISO, subDays } from 'date-fns';
import { Activity, Calendar, Flame, HeartPulse, PlusCircle, Trophy, Utensils } from 'lucide-react';
import { buttonClass } from '../components/UI/buttonClass';
import { Card } from '../components/UI/Card';
import { DataGate } from '../components/UI/DataGate';
import { PageHeader } from '../components/UI/PageHeader';
import { SPORT_COLORS, axisProps, gridProps, tooltipProps } from '../components/UI/chartTheme';
import { sumLoad, toDay } from '../utils/calculations';
import { formatDay, formatDuration } from '../utils/format';
import { getRecovery, whyNoInsights } from '../utils/insights';
import { getHallOfFame, getWeekLoadChange, getWeeklyDistance } from '../utils/metrics';

const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'];
const SERIES = [
  { sport: 'Running', label: 'Run' },
  { sport: 'Cycling', label: 'Cycle' },
  { sport: 'Swimming', label: 'Swim' },
  { sport: 'Strength Training', label: 'Strength' },
];

const TONES = {
  accent: { icon: 'bg-accent/10 text-accent', bar: 'bg-accent' },
  purple: { icon: 'bg-swim/10 text-swim', bar: 'bg-swim' },
  warning: { icon: 'bg-warning/10 text-warning', bar: 'bg-warning' },
  success: { icon: 'bg-success/10 text-success', bar: 'bg-success' },
};

const NO_RECOVERY = {
  history: 'Needs 4 weeks of workouts to compare with',
  strava: 'Not worked out while recent workouts come from Strava',
};
const textLink = 'inline-flex min-h-11 items-center text-sm font-semibold text-accent hover:underline';

const StatCard = ({ label, value, note, badge, progress, link, icon: Icon, tone }) => (
  <Card>
    <div role="group" aria-label={label}>
      <div className="flex justify-between items-start mb-2">
        <div className={`p-2 rounded-xl ${TONES[tone].icon}`}><Icon aria-hidden="true" /></div>
        {badge && <span className="text-xs font-semibold text-muted">{badge}</span>}
      </div>
      <p className="text-xs font-semibold text-muted mb-1">{label}</p>
      <p className="text-3xl font-black text-ink font-display">{value}</p>
      <p className="text-xs text-muted mt-1">{note}</p>
      {progress != null && (
        <div className="mt-2.5 w-full bg-track rounded-full h-1.5 overflow-hidden">
          <div className={`h-full rounded-full ${TONES[tone].bar}`} style={{ width: `${Math.min(100, progress)}%` }} />
        </div>
      )}
      {link && <Link to={link.to} className={textLink}>{link.text}</Link>}
    </div>
  </Card>
);

const Panel = ({ title, icon: Icon, className = '', children }) => (
  <Card className={className}>
    <section aria-label={title}>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-black text-ink font-display">{title}</h2>
        {Icon && <Icon size={18} className="text-accent" aria-hidden="true" />}
      </div>
      {children}
    </section>
  </Card>
);

const Snapshot = () => {
  const workouts = useSelector((state) => state.workouts.data);
  const nutrition = useSelector((state) => state.nutrition.data);
  const races = useSelector((state) => state.races.data);
  const records = useSelector((state) => state.prs.data);
  const { targets } = useSelector((state) => state.settings);

  const today = new Date();
  const todayKey = toDay(today);

  const todaysLoad = sumLoad(workouts.filter((w) => w.date === todayKey));
  const change = getWeekLoadChange(workouts, today);
  const distance = getWeeklyDistance(workouts, today);
  const distanceTarget = (Number(targets.weeklyRunKm) || 0) + (Number(targets.weeklyCycleKm) || 0);
  const recovery = getRecovery(workouts, today);
  const calories = MEALS.flatMap((meal) => nutrition[todayKey]?.[meal] ?? []).reduce((sum, item) => sum + item.calories, 0);
  const calorieTarget = Number(targets.dailyCalories) || 0;

  const week = Array.from({ length: 7 }, (_, i) => {
    const date = subDays(today, 6 - i);
    const thatDay = workouts.filter((w) => w.date === toDay(date));
    return {
      name: format(date, 'EEE'),
      ...Object.fromEntries(SERIES.map(({ sport, label }) => [label, sumLoad(thatDay.filter((w) => w.sport === sport))])),
    };
  });
  const hasLoadThisWeek = week.some((entry) => SERIES.some(({ label }) => entry[label] > 0));

  const upcomingRaces = races
    .map((race) => ({ ...race, daysLeft: differenceInCalendarDays(parseISO(race.date), today) }))
    .filter((race) => race.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, 3);
  const hallOfFame = getHallOfFame(records, 4);

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Training load"
          tone="accent"
          icon={Activity}
          value={Math.round(todaysLoad)}
          note="From today's workouts"
          badge={change != null && `${change > 0 ? '+' : ''}${change}% this week`}
        />
        <StatCard
          label="Weekly distance"
          tone="purple"
          icon={Flame}
          value={`${Math.round(distance)} km`}
          note={distanceTarget ? `Running and cycling, ${distanceTarget} km target` : 'Running and cycling'}
          progress={distanceTarget ? (distance / distanceTarget) * 100 : null}
        />
        <StatCard
          label="Nutrition"
          tone="warning"
          icon={Utensils}
          value={`${calories} kcal`}
          note={calorieTarget ? `Logged today, ${calorieTarget} kcal target` : 'Logged today'}
          progress={calorieTarget ? (calories / calorieTarget) * 100 : null}
        />
        <StatCard
          label="Recovery"
          tone="success"
          icon={HeartPulse}
          value={recovery == null ? '–' : recovery.toFixed(1)}
          note={recovery == null ? NO_RECOVERY[whyNoInsights(workouts, today)] : 'Out of 10, from recent load and rest days'}
          link={recovery == null ? null : { to: '/analytics#insights', text: 'How this is worked out' }}
          progress={recovery == null ? null : recovery * 10}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel title="Load, last 7 days" className="lg:col-span-8">
          {hasLoadThisWeek ? (
            <>
              <ul className="flex flex-wrap gap-4 mb-3">
                {SERIES.map(({ sport, label }) => (
                  <li key={label} className="flex items-center gap-1.5 text-xs text-muted">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: SPORT_COLORS[sport] }} /> {label}
                  </li>
                ))}
              </ul>
              <div className="h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={week} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid {...gridProps} vertical={false} />
                    <XAxis dataKey="name" {...axisProps} axisLine={false} dy={10} />
                    <YAxis {...axisProps} axisLine={false} />
                    <Tooltip {...tooltipProps} />
                    {SERIES.map(({ sport, label }) => (
                      <Bar key={label} dataKey={label} stackId="load" fill={SPORT_COLORS[sport]} maxBarSize={48} />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          ) : (
            <p className="py-16 text-center text-sm text-muted">
              No workouts in the last 7 days. Your training load appears here once you log one.
            </p>
          )}
        </Panel>

        <div className="lg:col-span-4 space-y-4">
          <Panel title="Race Clock" icon={Calendar}>
            {upcomingRaces.length ? (
              <ul className="space-y-2">
                {upcomingRaces.map((race) => (
                  <li key={race.id} className="flex justify-between items-center py-2 px-3 rounded-xl bg-raised">
                    <div>
                      <p className="text-sm font-bold text-ink">{race.name}</p>
                      <p className="text-xs text-muted">
                        {race.distance} km, target {formatDuration(race.targetTime)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xl font-black text-ink">{race.daysLeft}</p>
                      <p className="text-xs text-muted">days left</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">
                No upcoming races. <Link to="/races" className={textLink}>Add a race</Link>
              </p>
            )}
          </Panel>

          <Panel title="Hall of Fame" icon={Trophy}>
            {hallOfFame.length ? (
              <>
                <ul className="grid grid-cols-2 gap-2 mb-3">
                  {hallOfFame.map((record) => (
                    <li key={`${record.sport}-${record.event}`} className="p-3 rounded-xl bg-raised">
                      <p className="text-xs text-muted">{record.sport} {record.event}</p>
                      <p className="text-lg font-black text-ink">{formatDuration(record.value)}</p>
                      <p className="text-xs text-muted">{formatDay(record.date)}</p>
                    </li>
                  ))}
                </ul>
                <Link to="/prs" className={textLink}>See all records</Link>
              </>
            ) : (
              <p className="text-sm text-muted">
                Your best times at standard distances, such as 5K or 10K, appear here.
              </p>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
};

const Dashboard = () => {
  const name = useSelector((state) => state.settings.profile.name);
  const isNew = useSelector((state) => state.workouts.loaded && state.workouts.data.length === 0);
  return (
    <div className="space-y-5">
      <PageHeader
        title="Today's Snapshot"
        action={<Link to="/log" className={buttonClass()}><PlusCircle size={18} aria-hidden="true" /> {isNew ? 'Log your first workout' : 'Log workout'}</Link>}
      >
        {name ? `Welcome back, ${name}.` : 'Welcome back.'}
      </PageHeader>
      <DataGate needs={['workouts', 'nutrition', 'races', 'prs', 'settings']} label="your training">
        <Snapshot />
      </DataGate>
    </div>
  );
};

export default Dashboard;
