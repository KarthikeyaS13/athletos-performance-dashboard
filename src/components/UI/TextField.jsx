import { useId } from 'react';

const inputClass =
  'w-full min-h-11 rounded-xl border-2 border-line bg-surface px-4 py-2 text-base text-ink placeholder-muted aria-[invalid=true]:border-danger focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/50 sm:text-sm';

/** A labelled input, select or textarea. Problems and hints are read out together with the field. */
export const TextField = ({ label, hint, error, as: Control = 'input', className = '', children, ...props }) => {
  const id = useId();
  const describedBy = [error && `${id}-error`, hint && `${id}-hint`].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`space-y-1 ${className}`}>
      <label htmlFor={id} className="text-sm font-medium text-ink">{label}</label>
      <Control
        id={id}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        className={`${inputClass} ${Control === 'textarea' ? 'min-h-24' : ''}`}
        {...props}
      >
        {children}
      </Control>
      {error && <p id={`${id}-error`} className="text-sm text-danger">{error}</p>}
      {hint && <p id={`${id}-hint`} className="text-xs text-muted">{hint}</p>}
    </div>
  );
};
