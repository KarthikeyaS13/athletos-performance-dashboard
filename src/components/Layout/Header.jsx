import { Zap } from 'lucide-react';
import { ThemeToggle } from '../UI/ThemeToggle';

const Header = () => (
  <header className="flex h-14 items-center justify-between border-b border-line bg-surface px-4 md:justify-end md:px-6">
    <span className="flex items-center gap-2 font-display text-lg font-black italic tracking-tighter text-ink md:hidden">
      <span className="rounded-lg bg-accent p-1.5 text-white"><Zap size={16} aria-hidden="true" /></span> AthleteOS
    </span>
    <ThemeToggle />
  </header>
);

export default Header;
