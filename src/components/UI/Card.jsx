export const Card = ({ children, flush = false, className = '' }) => (
  <div className={`rounded-2xl border border-line bg-surface shadow-sm ${flush ? 'overflow-hidden' : 'p-5'} ${className}`}>{children}</div>
);
