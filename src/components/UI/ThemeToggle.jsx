import { useDispatch, useSelector } from 'react-redux';
import { Moon, Sun } from 'lucide-react';
import { setTheme } from '../../store/slices/uiSlice';

export const ThemeToggle = ({ className = '' }) => {
  const theme = useSelector((state) => state.ui.theme);
  const dispatch = useDispatch();
  const next = theme === 'dark' ? 'light' : 'dark';
  const Icon = next === 'light' ? Sun : Moon;

  const change = () => {
    document.documentElement.classList.toggle('dark', next === 'dark');
    dispatch(setTheme(next));
    try {
      localStorage.setItem('athleteos_theme', next);
    } catch {
      // Storage can be blocked; the choice then lasts until the page closes
    }
  };

  return (
    <button type="button" onClick={change} aria-label={`Switch to ${next} mode`} className={`flex h-11 w-11 items-center justify-center rounded-full text-ink hover:bg-raised transition-colors ${className}`}>
      <Icon size={20} aria-hidden="true" />
    </button>
  );
};
