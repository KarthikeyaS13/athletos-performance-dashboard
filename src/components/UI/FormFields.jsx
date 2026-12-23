import { useId } from 'react';
import { useField } from 'formik';
import { TextField } from './TextField';

const problem = (meta) => (meta.touched && meta.error) || undefined;

/** A TextField tied to a Formik form. */
export const FormField = ({ name, ...props }) => {
  const [field, meta] = useField(name);
  return <TextField {...field} value={field.value ?? ''} error={problem(meta)} {...props} />;
};

const UNITS = ['Hours', 'Minutes', 'Seconds'];

const toParts = (value) => {
  const parts = (value || '').split(':').map((part) => Number(part) || 0);
  return [...Array(Math.max(0, 3 - parts.length)).fill(0), ...parts].slice(-3);
};

/** Hours, minutes and seconds, stored as HH:MM:SS. */
export const DurationField = ({ name, label }) => {
  const id = useId();
  const [field, meta, { setValue, setTouched }] = useField(name);
  const parts = toParts(field.value);
  const error = problem(meta);

  const change = (index, text) => {
    const next = parts.map((part, i) => (i === index ? Math.max(0, Math.trunc(Number(text) || 0)) : part));
    setValue(next.some(Boolean) ? next.map((part) => String(part).padStart(2, '0')).join(':') : '');
  };

  return (
    <fieldset
      aria-describedby={error ? `${id}-error` : undefined}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setTouched(true)}
      className="space-y-1"
    >
      <legend className="text-sm font-medium text-ink">{label}</legend>
      <div className="grid grid-cols-3 gap-2">
        {UNITS.map((unit, i) => (
          <div key={unit}>
            <input
              id={`${id}-${unit}`}
              type="number"
              inputMode="numeric"
              min="0"
              max={i === 0 ? 999 : 59}
              placeholder="0"
              value={parts[i] || ''}
              onChange={(e) => change(i, e.target.value)}
              aria-invalid={error ? true : undefined}
              className="w-full min-h-11 rounded-xl border-2 border-line bg-surface px-3 py-2 text-base text-ink placeholder-muted aria-[invalid=true]:border-danger focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/50 sm:text-sm"
            />
            <label htmlFor={`${id}-${unit}`} className="text-xs text-muted">{unit}</label>
          </div>
        ))}
      </div>
      {error && <p id={`${id}-error`} className="text-sm text-danger">{error}</p>}
    </fieldset>
  );
};

/** Effort from 1 to 10. */
export const EffortField = ({ name }) => {
  const id = useId();
  const [field] = useField({ name, type: 'range' });
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className="text-sm font-medium text-ink">Effort</label>
        <span className="font-bold text-accent" aria-hidden="true">{field.value} / 10</span>
      </div>
      <input
        {...field}
        id={id}
        type="range"
        min="1"
        max="10"
        aria-valuetext={`${field.value} out of 10`}
        aria-describedby={`${id}-hint`}
        className="h-11 w-full cursor-pointer accent-accent"
      />
      <p id={`${id}-hint`} className="text-xs text-muted">How hard it felt: 1 is very easy, 10 is all you had.</p>
    </div>
  );
};
