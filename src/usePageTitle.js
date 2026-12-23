import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const TITLES = {
  '/': 'Dashboard',
  '/privacy': 'Privacy',
  '/log': 'Log Workout',
  '/history': 'Training History',
  '/nutrition': 'Nutrition Tracker',
  '/races': 'Race Planner',
  '/prs': 'Personal Records',
  '/analytics': 'Analytics',
  '/report': 'Weekly Report',
  '/leaderboard': 'Leaderboard',
  '/settings': 'Settings',
  '/admin': 'Admin',
  '/strava/callback': 'Connect Strava',
};

const PUBLIC_TITLES = {
  '/': 'Training, nutrition and race planning',
  '/signup': 'Create account',
  '/forgot-password': 'Forgot password',
  '/reset-password': 'Reset password',
  '/demo': 'Live demo',
  '/privacy': 'Privacy',
};

/** Keeps the browser tab in step with the page, which also names it for screen readers. */
export const usePageTitle = (signedIn) => {
  const { pathname } = useLocation();
  const page = signedIn ? TITLES[pathname] ?? PUBLIC_TITLES[pathname] ?? 'Page not found' : PUBLIC_TITLES[pathname] ?? 'Sign in';

  useEffect(() => {
    document.title = page ? `${page} | AthleteOS` : 'AthleteOS';
  }, [page]);
};
