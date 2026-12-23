import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { AuthShell, Notice, SubmitButton } from '../components/Auth/AuthShell';
import { EmailField, PasswordField } from '../components/Auth/AuthFields';
import { GoogleButton } from '../components/Auth/GoogleButton';
import { DemoButton } from '../components/Demo/DemoButton';
import { useSignInOptions } from '../hooks';
import { clearError, login, requestPasswordReset, signup } from '../store/slices/authSlice';

const copy = {
  login: { subtitle: 'Welcome back, Athlete', submit: 'Sign in' },
  signup: { subtitle: 'Begin your athletic journey', submit: 'Create account' },
  forgot: { subtitle: "We'll email you a link to choose a new password", submit: 'Send reset link' },
};

const GOOGLE_PROBLEMS = {
  use_password: 'This email already has an account. Sign in with its password, then connect Google in Settings.',
  cancelled: 'Google sign-in was cancelled.',
  unverified: 'Google has not verified this email address yet. Verify it with Google or use email and password.',
  inactive: 'This account has been deactivated.',
  failed: 'Google sign-in did not finish. Please try again.',
};

const linkTo = (label, to, state) => (
  <Link to={to} state={state} className="inline-flex min-h-11 items-center text-accent hover:underline font-bold">{label}</Link>
);

/** `mode` is 'login', 'signup' or 'forgot'; each has its own address. */
const Auth = ({ mode }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [resetRequested, setResetRequested] = useState(false);

  const dispatch = useDispatch();
  const { loading, error } = useSelector((state) => state.auth);
  const { state } = useLocation(); // the page to open after signing in
  const [params] = useSearchParams();
  const google = useSignInOptions()?.google;

  const googleResult = params.get('google');
  const googleProblem = googleResult && !formError && !error ? GOOGLE_PROBLEMS[googleResult] ?? GOOGLE_PROBLEMS.failed : '';

  useEffect(() => {
    dispatch(clearError());
  }, [dispatch]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (mode === 'login') {
      dispatch(login({ email, password }));
    } else if (mode === 'signup') {
      if (password !== confirmPassword) {
        setFormError('Passwords do not match.');
        return;
      }
      dispatch(signup({ email, password }));
    } else {
      const result = await dispatch(requestPasswordReset(email));
      if (!result.error) setResetRequested(true);
    }
  };

  return (
    <AuthShell
      subtitle={copy[mode].subtitle}
      footer={
        <>
          {mode === 'login' && <>New to AthleteOS? {linkTo('Create an account', '/signup', state)}</>}
          {mode === 'signup' && <>Already have an account? {linkTo('Go to sign in', '/login', state)}</>}
          {mode === 'forgot' && linkTo('Back to sign in', '/login', state)}
        </>
      }
    >
      {(formError || error || googleProblem) && <Notice type="error">{formError || error || googleProblem}</Notice>}
      {resetRequested ? (
        <Notice type="success">
          If that email has an account, a reset link is on its way. It expires in 30 minutes.
        </Notice>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          <EmailField value={email} onChange={setEmail} />
          {mode !== 'forgot' && (
            <PasswordField
              label="Password"
              value={password}
              onChange={setPassword}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
          )}
          {mode === 'signup' && (
            <PasswordField
              label="Confirm password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              autoComplete="new-password"
            />
          )}
          {mode === 'login' && (
            <div className="flex justify-end text-xs">{linkTo('Forgot password?', '/forgot-password', state)}</div>
          )}
          <SubmitButton loading={loading}>{copy[mode].submit}</SubmitButton>
        </form>
      )}
      {mode !== 'forgot' && (
        <div className="mt-5 space-y-3">
          {google && (
            <>
              <p className="text-center text-xs font-semibold text-muted">or</p>
              <GoogleButton />
            </>
          )}
          <DemoButton size="md" variant="secondary" />
          <p className="text-center text-xs text-muted">The demo needs no account and uses sample data.</p>
        </div>
      )}
    </AuthShell>
  );
};

export default Auth;
