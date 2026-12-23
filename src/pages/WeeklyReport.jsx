import { useState } from 'react';
import { useSelector } from 'react-redux';
import { format } from 'date-fns';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { Button } from '../components/UI/Button';
import { Card } from '../components/UI/Card';
import { DataGate } from '../components/UI/DataGate';
import { PageHeader } from '../components/UI/PageHeader';
import { NoWorkouts } from '../components/Workouts/NoWorkouts';
import { inLastDays, sumLoad } from '../utils/calculations';
import { formatDay, formatDuration } from '../utils/format';
import { formatDistance } from '../utils/workoutSchema';

const Total = ({ label, value }) => (
  <div>
    <dt className="text-sm text-muted">{label}</dt>
    <dd className="text-3xl font-bold text-ink">{value}</dd>
  </div>
);

const Week = ({ workouts, today }) => {
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');

  const save = async (name) => {
    setExporting(true);
    setError('');
    try {
      const reports = await import('../utils/reports');
      await reports[name](workouts, today);
    } catch {
      setError('Could not create the file. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <Card>
        <h2 className="text-lg font-bold text-ink">Week ending {format(today, 'MMM d, yyyy')}</h2>
        <dl className="my-4 flex gap-10">
          <Total label="Workouts" value={workouts.length} />
          <Total label="Total load" value={Math.round(sumLoad(workouts))} />
        </dl>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" disabled={exporting} onClick={() => save('downloadWeekPdf')}><FileText size={16} aria-hidden="true" /> Export PDF</Button>
          <Button variant="secondary" size="sm" disabled={exporting} onClick={() => save('downloadWeekSheet')}><FileSpreadsheet size={16} aria-hidden="true" /> Export Excel</Button>
        </div>
        {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      </Card>
      <section aria-labelledby="week-workouts">
        <h2 id="week-workouts" className="mb-2 text-lg font-bold text-ink">Workouts</h2>
        <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
          {workouts.map((w) => (
            <li key={w.id} className="flex items-center justify-between gap-4 px-4 py-3">
              <div>
                <p className="font-semibold text-ink">{[w.sport, w.type].filter(Boolean).join(', ')}</p>
                <p className="text-sm text-muted">{[formatDay(w.date, 'EEE, MMM d'), formatDistance(w), formatDuration(w.duration)].filter(Boolean).join(', ')}</p>
              </div>
              <p className="text-right text-sm text-muted">Load <span className="block text-lg font-bold text-ink">{w.loadScore}</span></p>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
};

const WeeklyReport = () => {
  const today = new Date();
  const workouts = inLastDays(useSelector((state) => state.workouts.data), today, 7);
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader title="Weekly Report">Your last 7 days of training, ready to download.</PageHeader>
      <DataGate needs={['workouts']} label="your workouts">
        {workouts.length
          ? <Week workouts={workouts} today={today} />
          : <NoWorkouts title="No workouts this week">Log a workout from the last 7 days to build your report.</NoWorkouts>}
      </DataGate>
    </div>
  );
};

export default WeeklyReport;
