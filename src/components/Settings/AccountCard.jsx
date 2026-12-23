import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { Download, Trash2 } from 'lucide-react';
import { GoogleButton } from '../Auth/GoogleButton';
import { useSignInOptions } from '../../hooks';
import { Button } from '../UI/Button';
import { Card } from '../UI/Card';
import { Dialog } from '../UI/Dialog';
import { TextField } from '../UI/TextField';
import { sessionEnded } from '../../store/slices/authSlice';
import { api } from '../../utils/api';
import { saveFile } from '../../utils/download';

const DeleteAccountDialog = ({ email, hasPassword, onClose }) => {
  const dispatch = useDispatch();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [deleted, setDeleted] = useState(false);
  const signOut = () => dispatch(sessionEnded());

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { stravaRevoked } = await api.post('/account/delete', { password });
      if (stravaRevoked) signOut();
      else setDeleted(true);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  if (deleted) {
    return (
      <Dialog title="Your account is deleted" onClose={signOut}>
        <p className="text-sm text-muted mb-6">
          We could not reach Strava to end the connection there. Remove AthleteOS under Settings, My Apps on strava.com.
        </p>
        <Button onClick={signOut}>Done</Button>
      </Dialog>
    );
  }

  return (
    <Dialog title="Delete your account?" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-muted">
          This permanently deletes {email} with all workouts, records, meals, races and settings, and disconnects Strava.
          It cannot be undone, so download your data first if you may want it.
        </p>
        {hasPassword && <TextField
          label="Your password" type="password" autoComplete="current-password" required
          value={password} onChange={(e) => setPassword(e.target.value)}
        />}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="danger" disabled={busy || (hasPassword && !password)}>Delete my account</Button>
        </div>
      </form>
    </Dialog>
  );
};

const GOOGLE_RESULTS = {
  connected: { role: 'status', text: 'Google is connected. You can now sign in with it.' },
  already_used: { role: 'alert', text: 'That Google account already belongs to another AthleteOS account.' },
  failed: { role: 'alert', text: 'Google was not connected. Please try again.' },
};

const AccountCard = () => {
  const [params] = useSearchParams();
  const googleOffered = useSignInOptions()?.google;
  const [signIn, setSignIn] = useState(null); // { hasPassword, google }
  const result = params.get('google') && (GOOGLE_RESULTS[params.get('google')] ?? GOOGLE_RESULTS.failed);

  useEffect(() => {
    api.get('/account/sign-in').then(setSignIn).catch(() => {}); // deleting still asks for a password
  }, []);

  const email = useSelector((state) => state.auth.user?.email);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const downloadData = async () => {
    setBusy(true);
    setError('');
    try {
      const data = await api.get('/account/export');
      saveFile(`athleteos-export-${format(new Date(), 'yyyy-MM-dd')}.json`, JSON.stringify(data, null, 2), 'application/json');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <h2 className="text-lg font-semibold text-ink mb-1">Your account</h2>
      <p className="text-sm text-muted mb-4 break-words">Signed in as {email}. The download is a JSON file with everything stored about you.</p>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={downloadData} disabled={busy}>
          <Download size={16} aria-hidden="true" /> Download my data
        </Button>
        <Button size="sm" variant="danger" onClick={() => setDeleting(true)}>
          <Trash2 size={16} aria-hidden="true" /> Delete account
        </Button>
      </div>
      {signIn?.google && <p className="mt-4 text-sm text-muted">You can sign in with Google{signIn.hasPassword ? ' or your password' : ''}.</p>}
      {signIn && !signIn.google && googleOffered && <div className="mt-4"><GoogleButton>Connect Google</GoogleButton></div>}
      {result && <p role={result.role} className={`mt-3 text-sm ${result.role === 'alert' ? 'text-danger' : 'text-muted'}`}>{result.text}</p>}
      {error && <p role="alert" className="mt-3 text-sm text-danger">{error}</p>}
      {deleting && <DeleteAccountDialog email={email} hasPassword={signIn?.hasPassword ?? true} onClose={() => setDeleting(false)} />}
    </Card>
  );
};

export default AccountCard;
