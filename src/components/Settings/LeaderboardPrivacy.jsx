import { useEffect, useState } from 'react';
import { Button } from '../UI/Button';
import { TextField } from '../UI/TextField';
import { api } from '../../utils/api';

/** Joining and leaving the leaderboard. Used in Settings and on the leaderboard itself. */
const LeaderboardPrivacy = ({ onChange }) => {
  const [saved, setSaved] = useState(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let current = true;
    api.get('/account/privacy')
      .then((privacy) => {
        if (!current) return;
        setSaved(privacy);
        setName(privacy.displayName);
      })
      .catch((err) => current && setError(err.message));
    return () => { current = false; };
  }, []);

  const save = async (showOnLeaderboard, displayName) => {
    setBusy(true);
    setError('');
    try {
      const privacy = await api.put('/account/privacy', { showOnLeaderboard, displayName });
      setSaved(privacy);
      setName(privacy.displayName);
      onChange?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const joined = saved?.showOnLeaderboard;
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        {joined
          ? 'Other athletes can see your display name, distances, time, calories, streak and score.'
          : 'You are not on the leaderboard. If you join, other athletes see your display name, distances, time, calories, streak and score.'}
        {' '}Workouts imported from Strava are never counted or shown.
      </p>
      {saved && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save(true, name.trim());
          }}
          className="space-y-3"
        >
          <TextField
            label="Display name" value={name} onChange={(e) => setName(e.target.value)} maxLength={30} required
            autoComplete="off" hint="Up to 30 characters. It does not have to be your real name."
          />
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="sm" disabled={busy || !name.trim() || (joined && name.trim() === saved.displayName)}>
              {joined ? 'Save name' : 'Join leaderboard'}
            </Button>
            {joined && (
              <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => save(false, saved.displayName)}>
                Leave leaderboard
              </Button>
            )}
          </div>
        </form>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
};

export default LeaderboardPrivacy;
