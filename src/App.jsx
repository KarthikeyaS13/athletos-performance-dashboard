import { Suspense, lazy, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import AdminRoute from './components/Auth/AdminRoute';
import { DemoBanner } from './components/Demo/DemoBanner';
import { LoadingState } from './components/UI/States';
import Landing from './pages/Landing';
import { LOADERS } from './store/loaders';
import { loadUser } from './store/slices/authSlice';
import { fetchStravaStatus, syncStravaActivities } from './store/slices/stravaSlice';
import { usePageTitle } from './usePageTitle';
import { rememberSignedIn, wasSignedIn } from './utils/signedInHint';

// Each page loads when it is first opened
const Layout = lazy(() => import('./components/Layout/Layout'));
const Auth = lazy(() => import('./pages/Auth'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const DemoEntry = lazy(() => import('./pages/DemoEntry'));
const Privacy = lazy(() => import('./pages/Privacy'));
const Unreachable = lazy(() => import('./pages/Unreachable'));
const NotFound = lazy(() => import('./pages/NotFound'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const LogWorkout = lazy(() => import('./pages/LogWorkout'));
const TrainingHistory = lazy(() => import('./pages/TrainingHistory'));
const NutritionTracker = lazy(() => import('./pages/NutritionTracker'));
const RacePlanner = lazy(() => import('./pages/RacePlanner'));
const PersonalRecords = lazy(() => import('./pages/PersonalRecords'));
const Analytics = lazy(() => import('./pages/Analytics'));
const WeeklyReport = lazy(() => import('./pages/WeeklyReport'));
const Settings = lazy(() => import('./pages/Settings'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const Leaderboard = lazy(() => import('./pages/Leaderboard'));
const StravaCallback = lazy(() => import('./pages/StravaCallback'));

const HOUR = 60 * 60 * 1000;

const FullPageLoading = () => (
  <main className="flex min-h-screen items-center justify-center bg-background">
    <LoadingState>Loading AthleteOS…</LoadingState>
  </main>
);

const SignedOutRoutes = ({ checking }) => {
  const { pathname, search } = useLocation();
  return (
    <Routes>
      <Route path="/" element={checking && wasSignedIn() ? <FullPageLoading /> : <Landing />} />
      <Route path="/login" element={<Auth key="login" mode="login" />} />
      <Route path="/signup" element={<Auth key="signup" mode="signup" />} />
      <Route path="/forgot-password" element={<Auth key="forgot" mode="forgot" />} />
      <Route path="/demo" element={checking ? <FullPageLoading /> : <DemoEntry />} />
      <Route path="*" element={checking ? <FullPageLoading /> : <Navigate to="/login" replace state={{ from: pathname + search }} />} />
    </Routes>
  );
};

const SignedInRoutes = () => {
  const { state } = useLocation();
  const goHome = <Navigate to={state?.from ?? '/'} replace />;
  return (
    <Routes>
      {['/login', '/signup', '/forgot-password', '/demo'].map((path) => <Route key={path} path={path} element={goHome} />)}
      <Route path="/" element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="log" element={<LogWorkout />} />
        <Route path="history" element={<TrainingHistory />} />
        <Route path="nutrition" element={<NutritionTracker />} />
        <Route path="races" element={<RacePlanner />} />
        <Route path="prs" element={<PersonalRecords />} />
        <Route path="analytics" element={<Analytics />} />
        <Route path="report" element={<WeeklyReport />} />
        <Route path="leaderboard" element={<Leaderboard />} />
        <Route path="admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
        <Route path="settings" element={<Settings />} />
        <Route path="strava/callback" element={<StravaCallback />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
};

function App() {
  const { user, initialized, unreachable } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const { pathname } = useLocation();
  usePageTitle(Boolean(user));

  useEffect(() => {
    localStorage.removeItem('athletos_token'); // sessions used to be kept here
    dispatch(loadUser());
  }, [dispatch]);

  useEffect(() => {
    if (initialized && !unreachable) rememberSignedIn(Boolean(user));
  }, [initialized, unreachable, user]);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    for (const load of Object.values(LOADERS)) dispatch(load());

    // Refresh imported workouts at most once an hour
    dispatch(fetchStravaStatus())
      .unwrap()
      .then(({ connected, athlete }) => {
        const lastSync = athlete?.lastSync ? new Date(athlete.lastSync).getTime() : 0;
        if (connected && Date.now() - lastSync > HOUR) dispatch(syncStravaActivities());
      })
      .catch(() => {}); // Settings shows connection problems
  }, [userId, dispatch]);

  return (
    <Suspense fallback={<FullPageLoading />}>
      <DemoBanner />
      {pathname === '/reset-password' ? <ResetPassword /> // must work whether or not someone is signed in
        : pathname === '/privacy' ? <Privacy />
          : unreachable && !user && wasSignedIn() ? <Unreachable />
            : user ? <SignedInRoutes /> : <SignedOutRoutes checking={!initialized} />}
    </Suspense>
  );
}

export default App;
