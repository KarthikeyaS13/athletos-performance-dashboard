import { useMemo } from 'react';
import { useSelector } from 'react-redux';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { format, subDays } from 'date-fns';
import { Insights } from '../components/Insights/Insights';
import { Card } from '../components/UI/Card';
import { CHART, SPORT_COLORS, axisProps, gridProps, tooltipProps } from '../components/UI/chartTheme';
import { DataGate } from '../components/UI/DataGate';
import { PageHeader } from '../components/UI/PageHeader';
import { NoWorkouts } from '../components/Workouts/NoWorkouts';
import { calculateATL, calculateCTL, inLastDays } from '../utils/calculations';
import { SPORTS } from '../utils/workoutSchema';

const DAYS = 30;
const WEEKS = 12;

const ChartCard = ({ title, text, className = '', children }) => (
  <Card className={className}>
    <h2 className="text-lg font-bold text-ink">{title}</h2>
    <p className="mb-4 mt-1 text-sm text-muted">{text}</p>
    {children}
  </Card>
);

const legendProps = { wrapperStyle: { fontSize: 12 } };

const ActivityMix = ({ workouts }) => {
  const counts = SPORTS.map((sport) => ({ sport, total: workouts.filter((w) => w.sport === sport).length }));
  if (!workouts.length) return <p className="py-10 text-center text-sm text-muted">No workouts in the last {DAYS} days.</p>;
  return (
    <ul className="space-y-4">
      {counts.map(({ sport, total }) => (
        <li key={sport}>
          <p className="mb-1 flex justify-between text-sm">
            <span className="font-medium text-ink">{sport}</span>
            <span className="text-muted">{total}</span>
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-track">
            <div className="h-full rounded-full" style={{ width: `${(total / workouts.length) * 100}%`, backgroundColor: SPORT_COLORS[sport] }} />
          </div>
        </li>
      ))}
    </ul>
  );
};

const Charts = ({ workouts }) => {
  const { load, distance } = useMemo(() => {
    const today = new Date();
    const km = (list, sport) => Math.round(list.filter((w) => w.sport === sport).reduce((sum, w) => sum + Number(w.distance), 0));
    return {
      load: Array.from({ length: DAYS + 1 }, (_, i) => {
        const date = subDays(today, DAYS - i);
        return { date: format(date, 'MMM d'), Fitness: Math.round(calculateCTL(workouts, date)), Fatigue: Math.round(calculateATL(workouts, date)) };
      }),
      distance: Array.from({ length: WEEKS }, (_, i) => {
        const end = subDays(today, (WEEKS - 1 - i) * 7);
        const week = inLastDays(workouts, end, 7);
        return { week: format(end, 'MMM d'), Running: km(week, 'Running'), Cycling: km(week, 'Cycling') };
      }),
    };
  }, [workouts]);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <ChartCard className="lg:col-span-2" title="Fitness and fatigue" text="Fitness is your average daily load over 28 days, fatigue over 7. Fatigue above fitness means a harder week than usual.">
        <div className="h-64">
          <ResponsiveContainer>
            <AreaChart data={load} margin={{ left: -20 }}>
              <CartesianGrid {...gridProps} vertical={false} />
              <XAxis dataKey="date" {...axisProps} minTickGap={30} />
              <YAxis {...axisProps} />
              <Tooltip {...tooltipProps} />
              <Legend {...legendProps} />
              <Area type="monotone" dataKey="Fitness" stroke={CHART.accent} strokeWidth={2} fill={CHART.accent} fillOpacity={0.2} />
              <Area type="monotone" dataKey="Fatigue" stroke={CHART.danger} strokeWidth={2} fill="none" strokeDasharray="5 5" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>

      <ChartCard title="Activity mix" text={`Number of workouts in the last ${DAYS} days.`}>
        <ActivityMix workouts={inLastDays(workouts, new Date(), DAYS)} />
      </ChartCard>

      <ChartCard title="Weekly distance" text="Kilometres in the 7 days up to each date.">
        <div className="h-56">
          <ResponsiveContainer>
            <BarChart data={distance} margin={{ left: -20 }}>
              <CartesianGrid {...gridProps} vertical={false} />
              <XAxis dataKey="week" {...axisProps} minTickGap={16} />
              <YAxis {...axisProps} />
              <Tooltip {...tooltipProps} />
              <Legend {...legendProps} />
              <Bar dataKey="Running" fill={SPORT_COLORS.Running} />
              <Bar dataKey="Cycling" fill={SPORT_COLORS.Cycling} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </ChartCard>
    </div>
  );
};

const Analytics = () => {
  const workouts = useSelector((state) => state.workouts.data);
  return (
    <div className="space-y-6">
      <PageHeader title="Analytics">How your training is changing, from the workouts you logged.</PageHeader>
      <DataGate needs={['workouts']} label="your workouts">
        {workouts.length ? (
          <>
            <Insights workouts={workouts} today={new Date()} />
            <Charts workouts={workouts} />
          </>
        ) : <NoWorkouts title="Nothing to analyse yet">Log a few workouts to see your load, activity mix and weekly distance.</NoWorkouts>}
      </DataGate>
    </div>
  );
};

export default Analytics;
