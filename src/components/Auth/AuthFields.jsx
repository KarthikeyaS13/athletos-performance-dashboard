import { useId, useState } from 'react';
import { Eye, EyeOff, Lock, Mail } from 'lucide-react';

const inputClass =
  'w-full pl-12 pr-12 py-3.5 bg-surface border border-line rounded-2xl focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent text-ink placeholder-muted transition-all font-medium';
const labelClass = 'text-xs font-bold text-muted uppercase tracking-wider pl-1';
const iconClass = 'absolute left-4 top-1/2 -translate-y-1/2 text-muted';

export const EmailField = ({ value, onChange }) => {
  const id = useId();
  return (
    <div className="space-y-2">
      <label htmlFor={id} className={labelClass}>Email address</label>
      <div className="relative">
        <Mail className={iconClass} size={18} aria-hidden="true" />
        <input
          id={id}
          type="email"
          autoComplete="email"
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="athlete@domain.com"
          className={inputClass}
        />
      </div>
    </div>
  );
};

export const PasswordField = ({ label, value, onChange, autoComplete }) => {
  const id = useId();
  const [visible, setVisible] = useState(false);
  return (
    <div className="space-y-2">
      <label htmlFor={id} className={labelClass}>{label}</label>
      <div className="relative">
        <Lock className={iconClass} size={18} aria-hidden="true" />
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="••••••••"
          className={inputClass}
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? 'Hide characters' : 'Show characters'}
          className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:text-ink"
        >
          {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
};
