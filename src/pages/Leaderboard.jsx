import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Activity, Calendar, Clock, Crown, Flame, Trophy, Zap } from 'lucide-react';
import { Card } from '../components/UI/Card';
import { EmptyState, ErrorState, LoadingState } from '../components/UI/States';
import LeaderboardPrivacy from '../components/Settings/LeaderboardPrivacy';
import { fetchLeaderboard } from '../store/slices/leaderboardSlice';

const count = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

const CATEGORIES = {
  overall: { label: 'Combined score', icon: Crown, value: (a) => `${a.score.toLocaleString()} pts` },
  running: { label: 'Running', icon: Zap, value: (a) => `${a.runningKm} km`, detail: (a) => count(a.runningSessions, 'run') },
  cycling: { label: 'Cycling', icon: Activity, value: (a) => `${a.cyclingKm} km`, detail: (a) => count(a.cyclingRides, 'ride') },
  calories: { label: 'Calories', icon: Flame, value: (a) => `${a.totalCalories.toLocaleString()} kcal`, detail: () => 'Estimated' },
  consistency: { label: 'Longest streak', icon: Calendar, value: (a) => count(a.streak, 'day') },
  workoutTime: { label: 'Workout time', icon: Clock, value: (a) => `${a.workoutHours} h` },
};

const MEDALS = {
  1: { className: 'border-warning shadow-lg', label: '🥇 1st' },
  2: { className: 'border-line', label: '🥈 2nd' },
  3: { className: 'border-line', label: '🥉 3rd' },
};

const Podium = ({ athletes, category }) => (
  <ul className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl mx-auto" aria-label="Top three">
    {athletes.map((a) => (
      <li key={a.athlete} className={`flex flex-col items-center gap-1 p-5 bg-surface rounded-2xl border ${MEDALS[a.rank].className}`}>
        <span className="text-xs font-bold text-muted">{MEDALS[a.rank].label}</span>
        <span className="font-bold text-ink text-center break-words max-w-full">{a.athlete}</span>
        <span className="text-lg font-black text-accent">{category.value(a)}</span>
      </li>
    ))}
  </ul>
);

const Leaderboard = () => {
  const dispatch = useDispatch();
  const { rankings, participating, error } = useSelector((state) => state.leaderboard);
  const [active, setActive] = useState('overall');
  const load = () => dispatch(fetchLeaderboard());

  useEffect(() => {
    dispatch(fetchLeaderboard());
  }, [dispatch]);

  const category = CATEGORIES[active];
  const athletes = rankings?.[active] ?? [];
  const topThree = athletes.filter((a) => a.rank <= 3);

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink">Leaderboard</h1>
        <p className="mt-0.5 text-sm text-muted">Only athletes who chose to join appear here, under a name they picked.</p>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {!rankings && !error && <LoadingState>Loading the leaderboard…</LoadingState>}

      {rankings && (
        <>
          {!participating && (
            <Card>
              <h2 className="text-lg font-semibold text-ink mb-1">Join in</h2>
              <LeaderboardPrivacy onChange={load} />
            </Card>
          )}

          <div className="flex flex-wrap gap-2" role="group" aria-label="Rank by">
            {Object.entries(CATEGORIES).map(([key, { label, icon: Icon }]) => (
              <button
                key={key}
                type="button"
                aria-pressed={active === key}
                onClick={() => setActive(key)}
                className={`flex min-h-11 items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-bold border transition-colors ${
                  active === key ? 'bg-accent/10 border-accent text-accent' : 'border-line text-muted hover:bg-raised hover:text-ink'
                }`}
              >
                <Icon size={16} aria-hidden="true" /> {label}
              </button>
            ))}
          </div>

          {athletes.length === 0 ? (
            <EmptyState icon={Trophy} title="No rankings yet">
              Athletes appear here once they join and log a workout that counts toward this ranking.
            </EmptyState>
          ) : (
            <>
              {athletes.length >= 3 && topThree.length === 3 && <Podium athletes={topThree} category={category} />}
              <div className="bg-surface border border-line rounded-2xl overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-raised text-xs text-muted">
                    <tr>
                      <th scope="col" className="py-3 px-4 w-16">Rank</th>
                      <th scope="col" className="py-3 px-4">Athlete</th>
                      <th scope="col" className="py-3 px-4 text-right">{category.label}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {athletes.map((a) => (
                      <tr key={a.athlete} className={a.isYou ? 'bg-accent/10' : ''}>
                        <td className="py-3 px-4 font-bold text-muted">{a.rank}</td>
                        <td className="py-3 px-4 font-semibold text-ink break-words">
                          {a.athlete} {a.isYou && <span className="text-xs font-bold text-accent">(You)</span>}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <span className="font-bold text-ink">{category.value(a)}</span>
                          {category.detail && <span className="block text-xs text-muted">{category.detail(a)}</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {active === 'overall' && (
                <p className="text-xs text-muted">
                  Score: 2 per running km, 0.5 per cycling km, 15 per day of your longest streak, 10 per workout and 20 per personal record.
                </p>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
};

export default Leaderboard;
