import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { NavLink } from 'react-router-dom';
import { LogOut, Menu } from 'lucide-react';
import { Dialog } from '../UI/Dialog';
import { logout } from '../../store/slices/authSlice';
import { ADMIN_ITEM, NAV_ITEMS } from './navItems';

const tabClass = 'flex flex-1 min-h-14 flex-col items-center justify-center gap-1 text-xs font-semibold';

/** Bottom navigation for small screens: the four main pages, and a menu with everything else. */
const MobileNav = () => {
  const isAdmin = useSelector((state) => state.auth.user?.role === 'Admin');
  const dispatch = useDispatch();
  const [open, setOpen] = useState(false);
  const more = [...NAV_ITEMS.filter((item) => !item.primary), ...(isAdmin ? [ADMIN_ITEM] : [])];

  return (
    <>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:hidden">
        {NAV_ITEMS.filter((item) => item.primary).map(({ name, short, path, icon: Icon }) => (
          <NavLink key={path} to={path} end={path === '/'} className={({ isActive }) => `${tabClass} ${isActive ? 'text-accent' : 'text-muted'}`}>
            <Icon size={20} aria-hidden="true" /> {short ?? name}
          </NavLink>
        ))}
        <button type="button" onClick={() => setOpen(true)} className={`${tabClass} text-muted`}>
          <Menu size={20} aria-hidden="true" /> More
        </button>
      </nav>
      {open && (
        <Dialog title="More" onClose={() => setOpen(false)}>
          <ul>
            {more.map(({ name, path, icon: Icon }) => (
              <li key={path}>
                <NavLink to={path} onClick={() => setOpen(false)} className="flex min-h-12 items-center gap-3 rounded-xl px-2 font-semibold hover:bg-raised">
                  <Icon size={20} className="text-accent" aria-hidden="true" /> {name}
                </NavLink>
              </li>
            ))}
            <li>
              <button type="button" onClick={() => dispatch(logout())} className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 font-semibold text-danger hover:bg-raised">
                <LogOut size={20} aria-hidden="true" /> Log out
              </button>
            </li>
          </ul>
        </Dialog>
      )}
    </>
  );
};

export default MobileNav;
