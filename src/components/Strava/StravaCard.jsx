import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link2Off, RefreshCw } from 'lucide-react';
import { Card } from '../UI/Card';
import { Button } from '../UI/Button';
import { ConfirmDialog } from '../UI/Dialog';
import { disconnectStrava, fetchStravaStatus, syncStravaActivities } from '../../store/slices/stravaSlice';
import { api } from '../../utils/api';
import { goTo } from '../../utils/navigation';

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

const StravaCard = () => {
  const { loaded, available, connected, athlete, syncing } = useSelector((state) => state.strava);
  const dispatch = useDispatch();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null); // { type: 'status' | 'alert', text }

  useEffect(() => {
    dispatch(fetchStravaStatus());
  }, [dispatch]);

  const run = async (work) => {
    setBusy(true);
    setMessage(null);
    try {
      const text = await work();
      if (text) setMessage({ type: 'status', text });
    } catch (err) {
      setMessage({ type: 'alert', text: typeof err === 'string' ? err : err.message });
    } finally {
      setBusy(false);
    }
  };

  const connect = () => run(async () => goTo((await api.post('/strava/authorize')).url));
  const sync = () =>
    run(async () => {
      const { importedCount } = await dispatch(syncStravaActivities()).unwrap();
      return importedCount ? `Imported ${plural(importedCount, 'new workout')}.` : 'Everything is up to date.';
    });
  const disconnect = () => {
    run(async () => {
      const { revoked } = await dispatch(disconnectStrava()).unwrap();
      return revoked
        ? 'Strava is disconnected.'
        : 'Strava is disconnected here, but we could not reach Strava. Remove AthleteOS under Settings, My Apps on strava.com.';
    });
  };

  return (
    <Card>
      <h2 className="text-lg font-semibold text-ink mb-1">Strava</h2>
      {!loaded && <p className="text-sm text-muted">Checking your connection…</p>}

      {loaded && !connected && !available && (
        <p className="text-sm text-muted">Connecting to Strava isn't available right now.</p>
      )}

      {loaded && !connected && available && (
        <>
          <p className="text-sm text-muted mb-4">
            Bring in the last 90 days of runs, rides, swims and strength sessions. Imported workouts are only visible to you.
          </p>
          <Button onClick={connect} disabled={busy} className="!bg-strava hover:!bg-strava/90">Connect with Strava</Button>
        </>
      )}

      {connected && (
        <>
          <div className="flex items-center gap-3 mb-3">
            {athlete?.profilePicture && <img src={athlete.profilePicture} alt="" className="w-10 h-10 rounded-full" />}
            <div>
              <p className="text-sm font-semibold text-ink">{athlete?.name || 'Connected'}</p>
              <p className="text-xs text-muted">
                {athlete?.lastSync ? `Last synced ${new Date(athlete.lastSync).toLocaleString()}` : 'Not synced yet'}
              </p>
            </div>
          </div>
          <p className="text-xs text-muted mb-4">
            Strava doesn't share how hard a workout felt, so imports start at effort 5. Edit them in Training History.
            Strava limits stored copies to 7 days, so open AthleteOS weekly to keep them.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={sync} disabled={busy || syncing}>
              <RefreshCw size={15} className={`${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
              {syncing ? 'Syncing…' : 'Sync now'}
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setConfirming(true)} disabled={busy}>
              <Link2Off size={15} aria-hidden="true" /> Disconnect
            </Button>
          </div>
        </>
      )}

      {message && (
        <p role={message.type} className={`mt-3 text-sm ${message.type === 'alert' ? 'text-danger' : 'text-muted'}`}>
          {message.text}
        </p>
      )}
      <p className="mt-4 text-xs text-muted">Powered by Strava</p>

      {confirming && (
        <ConfirmDialog title="Disconnect Strava?" confirmLabel="Disconnect Strava" onConfirm={disconnect} onClose={() => setConfirming(false)}>
          Your imported workouts will be removed from AthleteOS, along with any records they set. Workouts you logged
          yourself stay, and nothing changes on Strava.
        </ConfirmDialog>
      )}
    </Card>
  );
};

export default StravaCard;
