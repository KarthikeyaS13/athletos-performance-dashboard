import { useDispatch, useSelector } from 'react-redux';
import { Link } from 'react-router-dom';
import { Activity, Bike, Droplet, Trophy } from 'lucide-react';
import { Card } from '../components/UI/Card';
import { EmptyState, ErrorState, LoadingState } from '../components/UI/States';
import { fetchPRs } from '../store/slices/prsSlice';
import { formatDay, formatDuration } from '../utils/format';

const SPORTS = {
  Running: { icon: Activity, text: 'text-accent', border: 'border-t-accent' },
  Cycling: { icon: Bike, text: 'text-success', border: 'border-t-success' },
  Swimming: { icon: Droplet, text: 'text-swim', border: 'border-t-swim' },
};
const OTHER = { icon: Trophy, text: 'text-warning', border: 'border-t-warning' };

const RecordCard = ({ event, record, style }) => (
  <Card className={`border-t-4 ${style.border}`}>
    <div className="flex justify-between items-start mb-2">
      <h3 className="font-medium text-muted text-sm">{event}</h3>
      <Trophy size={16} className={style.text} aria-hidden="true" />
    </div>
    <p className="text-2xl font-bold text-ink tracking-tight">{formatDuration(record.value)}</p>
    {formatDay(record.date) && (
      <p className="text-xs text-muted mt-1.5">Set on {formatDay(record.date)}</p>
    )}
    <p className="mt-4 pt-2.5 border-t border-line text-xs text-muted">
      {record.previousValue ? `Previous best ${formatDuration(record.previousValue)}` : 'First recorded time'}
    </p>
  </Card>
);

const PersonalRecords = () => {
  const { data, loaded, error } = useSelector((state) => state.prs);
  const dispatch = useDispatch();
  const sports = Object.entries(data).filter(([, records]) => Object.keys(records).length > 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink tracking-tight">Personal Records</h1>
        <p className="text-muted mt-1 text-sm">Your fastest times at standard distances.</p>
      </div>

      {error && <ErrorState message={error} onRetry={() => dispatch(fetchPRs())} />}
      {!loaded && !error && sports.length === 0 && <LoadingState>Loading your records…</LoadingState>}
      {loaded && !error && sports.length === 0 && (
        <EmptyState
          icon={Trophy}
          title="No personal records yet"
          action={
            <Link to="/log" className="inline-flex px-5 py-2.5 rounded-xl bg-accent text-white text-sm font-semibold hover:bg-accent/90">
              Log a workout
            </Link>
          }
        >
          Log a run of 5K, 10K, half marathon or marathon distance, a 10K, 40K or 100K ride, or a 100m, 400m or 1500m
          swim. Your best time appears here.
        </EmptyState>
      )}

      {sports.map(([sport, records]) => {
        const style = SPORTS[sport] ?? OTHER;
        const Icon = style.icon;
        return (
          <section key={sport}>
            <h2 className="text-lg font-bold text-ink mb-2 flex items-center gap-2">
              <Icon size={24} className={style.text} aria-hidden="true" />
              {sport}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Object.entries(records).map(([event, record]) => (
                <RecordCard key={event} event={event} record={record} style={style} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
};

export default PersonalRecords;
