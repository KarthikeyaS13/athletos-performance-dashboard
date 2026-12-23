import { useEffect, useState, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { CHART, SPORT_COLORS, axisProps, tooltipProps } from '../components/UI/chartTheme';
import {
  fetchAdminAnalytics,
  fetchAdminUsers,
  updateAdminUser,
  fetchAdminWorkouts
} from '../store/slices/adminSlice';
import {
  Users,
  Activity,
  Calendar,
  Flame,
  Milestone,
  TrendingUp,
  Search,
  Filter,
  ArrowUpDown,
  UserCheck,
  UserMinus,
  ShieldAlert,
  Loader2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip
} from 'recharts';

import { distanceUnit } from '../utils/workoutSchema';

const COLORS = [...Object.values(SPORT_COLORS), CHART.danger];

const AdminDashboard = () => {
  const dispatch = useDispatch();
  const { analytics, users, workouts, loading, error } = useSelector(state => state.admin);
  const currentUser = useSelector(state => state.auth.user);

  const [activeTab, setActiveTab] = useState('overview');
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState({ column: 'joinDate', direction: 'desc' });

  useEffect(() => {
    dispatch(fetchAdminAnalytics());
    dispatch(fetchAdminUsers());
    dispatch(fetchAdminWorkouts());
  }, [dispatch]);

  // Handle User Status toggle
  const handleToggleStatus = (userId, currentStatus) => {
    if (userId === currentUser.id) {
      alert('You cannot deactivate your own account.');
      return;
    }
    const newStatus = currentStatus === 'Active' ? 'Inactive' : 'Active';
    dispatch(updateAdminUser({ id: userId, status: newStatus }));
  };

  // Handle User Role change
  const handleRoleChange = (userId, newRole) => {
    dispatch(updateAdminUser({ id: userId, role: newRole }));
  };

  // Filter & Sort Users
  const sortedAndFilteredUsers = useMemo(() => {
    let result = [...users];

    // Search
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      result = result.filter(
        u => u.name.toLowerCase().includes(term) || u.email.toLowerCase().includes(term)
      );
    }

    // Role Filter
    if (roleFilter !== 'All') {
      result = result.filter(u => u.role === roleFilter);
    }

    // Status Filter
    if (statusFilter !== 'All') {
      result = result.filter(u => u.status === statusFilter);
    }

    // Sorting
    result.sort((a, b) => {
      let aVal = a[sortBy.column];
      let bVal = b[sortBy.column];

      // Handle nulls/missing values
      if (aVal == null) aVal = '';
      if (bVal == null) bVal = '';

      if (typeof aVal === 'string') {
        return sortBy.direction === 'asc'
          ? aVal.localeCompare(bVal)
          : bVal.localeCompare(aVal);
      } else {
        return sortBy.direction === 'asc' ? aVal - bVal : bVal - aVal;
      }
    });

    return result;
  }, [users, searchTerm, roleFilter, statusFilter, sortBy]);

  const handleSort = (column) => {
    setSortBy(prev => ({
      column,
      direction: prev.column === column && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  if (loading && !analytics) {
    return (
      <div className="flex h-[80vh] w-full flex-col items-center justify-center text-muted">
        <Loader2 className="w-10 h-10 animate-spin text-accent mb-4" />
        <p className="font-semibold text-lg">Fetching platform metrics...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6 text-ink transition-colors duration-300">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-line pb-4">
        <div>
          <h1 className="text-2xl font-black font-display tracking-tight text-ink flex items-center gap-2">
            <ShieldAlert className="text-accent w-7 h-7" /> Admin Control Center
          </h1>
          <p className="text-sm text-muted">
            Monitor activity trends, manage users, and view activity across all accounts.
          </p>
        </div>

        {/* Tab Controls */}
        <div className="flex bg-raised p-1 rounded-xl w-fit">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
              activeTab === 'overview'
                ? 'bg-surface shadow-md text-accent'
                : 'text-muted hover:text-ink'
            }`}
          >
            Overview & Charts
          </button>
          <button
            onClick={() => setActiveTab('users')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
              activeTab === 'users'
                ? 'bg-surface shadow-md text-accent'
                : 'text-muted hover:text-ink'
            }`}
          >
            User Directory
          </button>
          <button
            onClick={() => setActiveTab('feed')}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
              activeTab === 'feed'
                ? 'bg-surface shadow-md text-accent'
                : 'text-muted hover:text-ink'
            }`}
          >
            Global Feed
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-danger/10 border border-danger/30 p-4 rounded-xl text-danger text-sm">
          {error}
        </div>
      )}

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && analytics && (
        <div className="space-y-6 animate-fade-in">
          {/* KPI Cards Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-surface border border-line p-4 rounded-2xl flex items-center gap-4">
              <div className="p-3 bg-accent/10 text-accent rounded-xl">
                <Users size={20} />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider font-bold text-muted">Total Users</p>
                <p className="text-xl font-black text-ink">{analytics.totalUsers}</p>
                <p className="text-[10px] text-success font-semibold mt-0.5">{analytics.activeUsers} active now</p>
              </div>
            </div>

            <div className="bg-surface border border-line p-4 rounded-2xl flex items-center gap-4">
              <div className="p-3 bg-success/10 text-success rounded-xl">
                <Activity size={20} />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider font-bold text-muted">Total Sessions</p>
                <p className="text-xl font-black text-ink">{analytics.totalWorkouts}</p>
                <p className="text-[10px] text-muted mt-0.5">{analytics.newUsersThisMonth} joins this month</p>
              </div>
            </div>

            <div className="bg-surface border border-line p-4 rounded-2xl flex items-center gap-4">
              <div className="p-3 bg-warning/10 text-warning rounded-xl">
                <Milestone size={20} />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider font-bold text-muted">Run / Cycle Dist</p>
                <p className="text-lg font-black text-ink">
                  {analytics.totalRunningDistance}k / {analytics.totalCyclingDistance}k
                </p>
                <p className="text-[10px] text-muted mt-0.5">Swim: {analytics.totalSwimmingDistance || 0} m</p>
              </div>
            </div>

            <div className="bg-surface border border-line p-4 rounded-2xl flex items-center gap-4">
              <div className="p-3 bg-danger/10 text-danger rounded-xl">
                <Flame size={20} />
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-wider font-bold text-muted">Total Burned</p>
                <p className="text-xl font-black text-ink">
                  {analytics.totalCaloriesBurned.toLocaleString()}
                </p>
                <p className="text-[10px] text-muted mt-0.5">Estimated Calories</p>
              </div>
            </div>
          </div>

          {/* Charts Area */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Weekly Activity Area Chart */}
            <div className="lg:col-span-2 bg-surface border border-line p-4 rounded-2xl space-y-3">
              <h3 className="text-sm font-bold text-ink flex items-center gap-1.5">
                <TrendingUp size={16} /> Weekly Training Volume Trends
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analytics.weeklyActivityTrends}>
                    <defs>
                      <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={CHART.accent} stopOpacity={0.3} />
                        <stop offset="95%" stopColor={CHART.accent} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="week" {...axisProps} />
                    <YAxis {...axisProps} />
                    <Tooltip {...tooltipProps} />
                    <Area type="monotone" dataKey="count" stroke={CHART.accent} strokeWidth={2} fillOpacity={1} fill="url(#colorCount)" name="Workouts Logged" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Sport Distribution Pie Chart */}
            <div className="bg-surface border border-line p-4 rounded-2xl space-y-3 flex flex-col justify-between">
              <h3 className="text-sm font-bold text-ink">Workout Distribution</h3>
              <div className="h-48 flex justify-center items-center">
                {analytics.workoutDistribution.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analytics.workoutDistribution}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="count"
                        nameKey="sport"
                      >
                        {analytics.workoutDistribution.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip {...tooltipProps} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-xs text-muted">No workout records available</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2 justify-center pb-2">
                {analytics.workoutDistribution.map((entry, index) => (
                  <div key={entry.sport} className="flex items-center gap-1.5 text-xs text-muted">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                    <span>{entry.sport} ({entry.count})</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Active Days bar chart */}
            <div className="bg-surface border border-line p-4 rounded-2xl space-y-3">
              <h3 className="text-sm font-bold text-ink flex items-center gap-1.5">
                <Calendar size={16} /> Most Active Training Days
              </h3>
              <div className="h-64">
                {analytics.activeDays.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.activeDays}>
                      <XAxis dataKey="day_name" {...axisProps} />
                      <YAxis {...axisProps} />
                      <Tooltip {...tooltipProps} />
                      <Bar dataKey="count" fill={CHART.success} radius={[4, 4, 0, 0]} name="Workouts Logged" />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <p className="text-xs text-muted flex items-center justify-center h-48">No activity trends logged yet</p>
                )}
              </div>
            </div>

            {/* Platform stats report helper */}
            <div className="lg:col-span-2 bg-gradient-to-tr from-accent/10 to-transparent border border-line p-6 rounded-2xl flex flex-col justify-between">
              <div className="space-y-3">
                <h3 className="text-base font-black tracking-tight text-accent">Activity per athlete</h3>
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <div className="border border-line p-3 rounded-xl bg-surface">
                    <p className="text-[10px] text-muted font-bold uppercase">Workouts per user</p>
                    <p className="text-sm font-black text-ink mt-1">
                      {analytics.totalUsers > 0 ? Math.round((analytics.totalWorkouts / analytics.totalUsers) * 10) / 10 : 0}
                    </p>
                  </div>
                  <div className="border border-line p-3 rounded-xl bg-surface">
                    <p className="text-[10px] text-muted font-bold uppercase">Joined this month</p>
                    <p className="text-sm font-black text-ink mt-1">
                      {analytics.newUsersThisMonth} of {analytics.totalUsers}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* USER MANAGEMENT TAB */}
      {activeTab === 'users' && (
        <div className="space-y-4 animate-fade-in">
          {/* Controls Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-surface p-4 rounded-2xl border border-line">
            {/* Search */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted w-4 h-4" />
              <input
                type="text"
                placeholder="Search by name or email..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full bg-raised border border-line rounded-xl py-2 pl-10 pr-4 text-sm focus:outline-none focus:border-accent"
              />
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <Filter size={14} className="text-muted" />
                <span className="text-xs text-muted font-medium">Role:</span>
                <select
                  value={roleFilter}
                  onChange={e => setRoleFilter(e.target.value)}
                  className="bg-raised border border-line rounded-xl px-3 py-1.5 text-xs focus:outline-none"
                >
                  <option value="All">All Roles</option>
                  <option value="Admin">Admin</option>
                  <option value="User">User</option>
                  <option value="Coach">Coach</option>
                  <option value="Manager">Manager</option>
                </select>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted font-medium">Status:</span>
                <select
                  value={statusFilter}
                  onChange={e => setStatusFilter(e.target.value)}
                  className="bg-raised border border-line rounded-xl px-3 py-1.5 text-xs focus:outline-none"
                >
                  <option value="All">All Status</option>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>
          </div>

          {/* Table Container */}
          <div className="bg-surface rounded-2xl border border-line overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-raised border-b border-line text-muted font-bold uppercase tracking-wider">
                  <th className="p-4 cursor-pointer hover:text-muted" onClick={() => handleSort('name')}>
                    <div className="flex items-center gap-1">User Info <ArrowUpDown size={12} /></div>
                  </th>
                  <th className="p-4 cursor-pointer hover:text-muted" onClick={() => handleSort('role')}>
                    <div className="flex items-center gap-1">Role <ArrowUpDown size={12} /></div>
                  </th>
                  <th className="p-4 cursor-pointer hover:text-muted" onClick={() => handleSort('status')}>
                    <div className="flex items-center gap-1">Status <ArrowUpDown size={12} /></div>
                  </th>
                  <th className="p-4 cursor-pointer hover:text-muted" onClick={() => handleSort('joinDate')}>
                    <div className="flex items-center gap-1">Joined <ArrowUpDown size={12} /></div>
                  </th>
                  <th className="p-4 text-center">Workouts</th>
                  <th className="p-4 text-center">Run / Cycle KM</th>
                  <th className="p-4 text-center">PRs</th>
                  <th className="p-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {sortedAndFilteredUsers.length > 0 ? (
                  sortedAndFilteredUsers.map(u => {
                    const initials = u.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
                    return (
                      <tr key={u.id} className="hover:bg-raised transition-colors">
                        {/* Avatar & User details */}
                        <td className="p-4 flex items-center gap-3">
                          {u.photo ? (
                            <img src={u.photo} alt={u.name} className="w-8 h-8 rounded-lg object-cover" />
                          ) : (
                            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-accent to-accent flex items-center justify-center font-bold text-white uppercase text-[10px]">
                              {initials}
                            </div>
                          )}
                          <div>
                            <p className="font-bold text-ink">{u.name}</p>
                            <p className="text-[10px] text-muted mt-0.5">{u.email}</p>
                          </div>
                        </td>

                        {/* Role selector */}
                        <td className="p-4">
                          <select
                            value={u.role}
                            onChange={e => handleRoleChange(u.id, e.target.value)}
                            className="bg-raised border border-transparent hover:border-line rounded-lg px-2 py-1 focus:outline-none"
                          >
                            <option value="User">User</option>
                            <option value="Admin">Admin</option>
                            <option value="Coach">Coach</option>
                            <option value="Manager">Manager</option>
                          </select>
                        </td>

                        {/* Status Badge */}
                        <td className="p-4">
                          <span className={`px-2 py-1 rounded-full font-bold text-[10px] ${
                            u.status === 'Active'
                              ? 'bg-success/10 text-success'
                              : 'bg-danger/10 text-danger'
                          }`}>
                            {u.status}
                          </span>
                        </td>

                        {/* Join Date / Last login */}
                        <td className="p-4">
                          <p className="font-medium">{u.joinDate}</p>
                          <p className="text-[10px] text-muted mt-0.5">
                            Last active: {u.lastLogin ? new Date(u.lastLogin).toLocaleDateString() : 'Never'}
                          </p>
                        </td>

                        {/* Workout Count */}
                        <td className="p-4 text-center font-bold text-muted">
                          {u.workoutCount}
                        </td>

                        {/* Distances */}
                        <td className="p-4 text-center text-muted">
                          <span className="font-bold">{u.runningDistance}</span> / <span className="font-bold">{u.cyclingDistance}</span>
                        </td>

                        {/* PRs */}
                        <td className="p-4 text-center font-bold text-accent">
                          {u.prCount}
                        </td>

                        {/* Toggle Status Action */}
                        <td className="p-4 text-center">
                          <button
                            onClick={() => handleToggleStatus(u.id, u.status)}
                            disabled={u.id === currentUser.id}
                            className={`p-1.5 rounded-lg border transition-all ${
                              u.id === currentUser.id
                                ? 'opacity-30 cursor-not-allowed'
                                : u.status === 'Active'
                                ? 'border-danger/30 hover:bg-danger/10 text-danger'
                                : 'border-success/30 hover:bg-success/10 text-success'
                            }`}
                            title={u.status === 'Active' ? 'Deactivate User' : 'Activate User'}
                          >
                            {u.status === 'Active' ? <UserMinus size={14} /> : <UserCheck size={14} />}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="8" className="p-8 text-center text-muted">
                      No users match the search queries.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* GLOBAL FEED TAB */}
      {activeTab === 'feed' && (
        <div className="space-y-4 max-w-3xl mx-auto animate-fade-in">
          <h3 className="text-sm font-bold text-ink flex items-center gap-1.5">
            <Activity size={16} /> Recent Platform Activity Logs
          </h3>
          <div className="relative border-l-2 border-line ml-4 space-y-6 py-2">
            {workouts.length > 0 ? (
              workouts.map((w) => (
                <div key={w.id} className="relative pl-6">
                  {/* Dot */}
                  <div className="absolute -left-[7px] top-1 w-3 h-3 rounded-full border-2 border-white bg-accent" />
                  
                  {/* Card content */}
                  <div className="bg-surface border border-line p-4 rounded-2xl space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-ink text-xs">{w.athlete}</span>
                        <span className="text-[10px] text-muted">•</span>
                        <span className="text-[10px] text-muted">{w.date}</span>
                      </div>
                      <span className={`px-2 py-0.5 rounded-full font-bold text-[9px] ${
                        w.sport === 'Running' ? 'bg-accent/10 text-accent' :
                        w.sport === 'Cycling' ? 'bg-warning/10 text-warning' :
                        w.sport === 'Swimming' ? 'bg-swim/10 text-swim' :
                        'bg-swim/10 text-swim'
                      }`}>
                        {w.sport}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[10px] text-muted pt-1">
                      <div>
                        <span className="font-bold text-ink">{w.distance || 0}</span> {distanceUnit(w.sport)}
                      </div>
                      <div>
                        Duration: <span className="font-bold text-ink">{w.duration}</span>
                      </div>
                      <div>
                        RPE: <span className="font-bold text-ink">{w.rpe}</span>/10
                      </div>
                    </div>

                    {w.notes && (
                      <p className="text-[10px] text-muted italic bg-raised p-2 rounded-xl">
                        "{w.notes}"
                      </p>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center p-8 text-muted">
                No activity logged across the platform yet.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
