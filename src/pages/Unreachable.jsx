import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { CloudOff } from 'lucide-react';
import { Button } from '../components/UI/Button';
import { loadUser } from '../store/slices/authSlice';

/** For someone who was signed in, while the server cannot confirm it. */
const Unreachable = () => {
  const dispatch = useDispatch();
  const [trying, setTrying] = useState(false);

  useEffect(() => {
    const reload = () => dispatch(loadUser());
    window.addEventListener('online', reload);
    return () => window.removeEventListener('online', reload);
  }, [dispatch]);

  const retry = async () => {
    setTrying(true);
    await dispatch(loadUser());
    setTrying(false);
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background p-6 text-center">
      <CloudOff size={40} className="text-muted" aria-hidden="true" />
      <h1 className="text-2xl font-bold text-ink">We can't reach AthleteOS</h1>
      <p className="max-w-md text-muted">
        Check your internet connection. What you saved is safe on the server, and it is not shown here because it could be out of date.
      </p>
      <Button onClick={retry} disabled={trying} className="mt-2">{trying ? 'Trying…' : 'Try again'}</Button>
    </main>
  );
};

export default Unreachable;
