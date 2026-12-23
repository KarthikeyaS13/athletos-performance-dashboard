import { AlertCircle, Loader2 } from 'lucide-react';
import { Button } from './Button';

export const LoadingState = ({ children = 'Loading…' }) => (
  <div role="status" className="flex flex-col items-center gap-3 py-16 text-muted">
    <Loader2 size={32} className="animate-spin text-accent" aria-hidden="true" />
    <p>{children}</p>
  </div>
);

export const ErrorState = ({ message, onRetry }) => (
  <div
    role="alert"
    className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 rounded-2xl border border-danger/30 bg-danger/10 text-danger text-sm"
  >
    <AlertCircle size={20} className="flex-shrink-0" aria-hidden="true" />
    <p className="flex-1">{message}</p>
    {onRetry && <Button variant="secondary" size="sm" onClick={onRetry}>Try again</Button>}
  </div>
);

export const EmptyState = ({ icon: Icon, title, children, action }) => (
  <div className="flex flex-col items-center text-center gap-2 py-12 px-6 rounded-2xl border border-dashed border-line">
    {Icon && <Icon size={36} className="text-muted mb-1" aria-hidden="true" />}
    <h2 className="text-lg font-bold text-ink">{title}</h2>
    <p className="max-w-md text-sm text-muted">{children}</p>
    {action && <div className="mt-3">{action}</div>}
  </div>
);
