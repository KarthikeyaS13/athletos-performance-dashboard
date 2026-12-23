import { useEffect, useRef, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import { Card } from '../components/UI/Card';
import { LoadingState } from '../components/UI/States';
import { connectStrava } from '../store/slices/stravaSlice';

const getProblem = (params) => {
  if (params.get('error') === 'access_denied') return 'AthleteOS did not get permission, so nothing was connected.';
  if (params.get('error') || !params.get('code')) return 'Strava did not finish the connection. Please try again.';
  return '';
};

const StravaCallback = () => {
  const [params] = useSearchParams();
  const dispatch = useDispatch();
  const [problem, setProblem] = useState(() => getProblem(params));
  const [connected, setConnected] = useState(false);
  const started = useRef(false); // the code works once, so never send it twice

  useEffect(() => {
    if (problem || started.current) return;
    started.current = true;
    dispatch(connectStrava({ code: params.get('code'), state: params.get('state'), scope: params.get('scope') }))
      .unwrap()
      .then(() => setConnected(true))
      .catch((message) => setProblem(message));
  }, [problem, params, dispatch]);

  return (
    <div className="max-w-md mx-auto py-16">
      <Card className="text-center">
        {!problem && !connected && <LoadingState>Connecting Strava…</LoadingState>}
        {connected && (
          <div role="status" className="space-y-3">
            <CheckCircle2 size={48} className="mx-auto text-success" aria-hidden="true" />
            <h1 className="text-xl font-bold text-ink">Strava is connected</h1>
            <p className="text-sm text-muted">Your recent workouts are being imported.</p>
          </div>
        )}
        {problem && (
          <div role="alert" className="space-y-3">
            <XCircle size={48} className="mx-auto text-danger" aria-hidden="true" />
            <h1 className="text-xl font-bold text-ink">Strava is not connected</h1>
            <p className="text-sm text-muted">{problem}</p>
          </div>
        )}
        {(problem || connected) && (
          <Link to="/settings" className="inline-block mt-6 text-sm font-semibold text-accent hover:underline">Back to Settings</Link>
        )}
      </Card>
    </div>
  );
};

export default StravaCallback;
