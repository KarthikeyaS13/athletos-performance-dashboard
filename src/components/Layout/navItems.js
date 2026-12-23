import { Award, BarChart2, Calendar, FileText, History, LayoutDashboard, PlusCircle, Settings, Shield, Trophy, Utensils } from 'lucide-react';

export const NAV_ITEMS = [
  { name: 'Dashboard', path: '/', icon: LayoutDashboard, primary: true },
  { name: 'Log Workout', short: 'Log', path: '/log', icon: PlusCircle, primary: true },
  { name: 'Training History', short: 'History', path: '/history', icon: History, primary: true },
  { name: 'Analytics', path: '/analytics', icon: BarChart2, primary: true },
  { name: 'Nutrition Tracker', path: '/nutrition', icon: Utensils },
  { name: 'Race Planner', path: '/races', icon: Calendar },
  { name: 'Personal Records', path: '/prs', icon: Award },
  { name: 'Weekly Report', path: '/report', icon: FileText },
  { name: 'Leaderboard', path: '/leaderboard', icon: Trophy },
  { name: 'Settings', path: '/settings', icon: Settings },
];

export const ADMIN_ITEM = { name: 'Admin', path: '/admin', icon: Shield };
