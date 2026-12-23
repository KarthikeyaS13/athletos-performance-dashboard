import { AlertCircle, CheckCircle2, Zap } from 'lucide-react';
import { ThemeToggle } from '../UI/ThemeToggle';

const noticeStyles = {
  error: 'bg-danger/10 border-danger/30 text-danger',
  success: 'bg-success/10 border-success/30 text-success',
};

export const Notice = ({ type, children }) => {
  const Icon = type === 'error' ? AlertCircle : CheckCircle2;
  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={`flex items-center gap-3 p-4 mb-6 rounded-2xl border text-sm font-medium ${noticeStyles[type]}`}
    >
      <Icon size={18} className="flex-shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </div>
  );
};

export const SubmitButton = ({ loading, disabled, children }) => (
  <button
    type="submit"
    disabled={loading || disabled}
    className="w-full py-4 bg-accent hover:bg-accent/90 disabled:opacity-50 text-white font-bold rounded-2xl flex items-center justify-center gap-2 shadow-lg shadow-accent/25 transition-all"
  >
    {loading && (
      <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" aria-hidden="true" />
    )}
    {children}
  </button>
);

export const AuthShell = ({ subtitle, children, footer }) => (
  <main className="min-h-screen flex items-center justify-center p-4 bg-background text-ink relative overflow-hidden font-sans transition-colors duration-300">
    <ThemeToggle className="absolute top-4 right-4 z-20" />
    <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-accent/20 rounded-full blur-[120px] pointer-events-none" />
    <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent/10 rounded-full blur-[120px] pointer-events-none" />

    <div className="w-full max-w-md p-8 rounded-3xl glass shadow-2xl relative z-10 animate-in fade-in zoom-in">
      <div className="flex flex-col items-center mb-8">
        <div className="p-3 bg-accent rounded-2xl shadow-lg shadow-accent/30 mb-3">
          <Zap className="text-white" size={32} aria-hidden="true" />
        </div>
        <h1 className="text-3xl font-black font-display tracking-tighter italic">AthleteOS</h1>
        <p className="text-sm text-muted mt-1.5 font-medium">{subtitle}</p>
      </div>
      {children}
      <div className="mt-8 pt-6 border-t border-line text-center text-sm font-medium text-muted">
        {footer}
      </div>
    </div>
  </main>
);
