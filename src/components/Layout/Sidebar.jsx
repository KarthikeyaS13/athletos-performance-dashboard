import { useDispatch, useSelector } from 'react-redux';
import { NavLink } from 'react-router-dom';
import { ChevronLeft, LogOut, Menu, Zap } from 'lucide-react';
import { logout } from '../../store/slices/authSlice';
import { toggleSidebar } from '../../store/slices/uiSlice';
import { ADMIN_ITEM, NAV_ITEMS } from './navItems';

const itemClass = 'flex w-full min-h-11 items-center gap-3 rounded-xl px-3 font-medium transition-colors';

const Sidebar = () => {
  const open = useSelector((state) => state.ui.sidebarOpen);
  const { user, error } = useSelector((state) => state.auth);
  const name = useSelector((state) => state.settings.profile?.name) || 'Athlete';
  const dispatch = useDispatch();
  const items = user?.role === 'Admin' ? [...NAV_ITEMS, ADMIN_ITEM] : NAV_ITEMS;
  const initials = name.split(' ').map((part) => part[0]).join('').toUpperCase().slice(0, 2);
  // Hidden from sight when collapsed, but still read out by screen readers.
  const labelClass = open ? 'truncate' : 'sr-only';

  return (
    <aside className={`sticky top-0 hidden h-screen flex-shrink-0 flex-col border-r border-line bg-surface md:flex ${open ? 'w-60' : 'w-[4.75rem]'}`}>
      <div className="flex h-16 items-center justify-between px-4">
        {open && (
          <span className="flex items-center gap-2 font-display text-xl font-black italic tracking-tighter text-ink">
            <span className="rounded-xl bg-accent p-2 text-white"><Zap size={18} aria-hidden="true" /></span> AthleteOS
          </span>
        )}
        <button
          type="button"
          aria-label={open ? 'Collapse menu' : 'Expand menu'}
          aria-expanded={open}
          onClick={() => dispatch(toggleSidebar())}
          className="flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:bg-raised hover:text-ink"
        >
          {open ? <ChevronLeft size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
        </button>
      </div>

      <nav aria-label="Main" className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
        {items.map(({ name: label, path, icon: Icon }) => (
          <NavLink
            key={path}
            to={path}
            end={path === '/'}
            title={open ? undefined : label}
            className={({ isActive }) => `${itemClass} ${isActive ? 'bg-accent/10 text-accent' : 'text-muted hover:bg-raised hover:text-ink'}`}
          >
            <Icon size={20} className="flex-shrink-0" aria-hidden="true" /> <span className={labelClass}>{label}</span>
          </NavLink>
        ))}
        <button
          type="button"
          title={open ? undefined : 'Log out'}
          onClick={() => dispatch(logout())}
          className={`${itemClass} text-danger hover:bg-raised`}
        >
          <LogOut size={20} className="flex-shrink-0" aria-hidden="true" /> <span className={labelClass}>Log out</span>
        </button>
        {error && !user?.isDemo && <p role="alert" className="px-3 text-xs text-danger">{error}</p>}
      </nav>

      <NavLink to="/settings" className="flex items-center gap-3 border-t border-line p-4 hover:bg-raised">
        <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-accent text-sm font-black text-white" aria-hidden="true">{initials}</span>
        {!open && <span className="sr-only">Settings for {name}</span>}
        {open && (
          <span className="min-w-0">
            <span className="sr-only">Settings for </span>
            <span className="block truncate text-sm font-bold text-ink">{name}</span>
            <span className="block truncate text-xs text-muted">{user?.isDemo ? 'Sample data' : user?.email}</span>
          </span>
        )}
      </NavLink>
    </aside>
  );
};

export default Sidebar;
