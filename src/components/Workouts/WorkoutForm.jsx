import { useState } from 'react';
import { Form, Formik } from 'formik';
import { Save } from 'lucide-react';
import { Button } from '../UI/Button';
import { DurationField, EffortField, FormField } from '../UI/FormFields';
import { LOAD_FORMULAS, calculateTrainingLoad, toDay } from '../../utils/calculations';
import { SPORTS, WORKOUT_TYPES, WorkoutSchema, distanceUnit } from '../../utils/workoutSchema';
import { SPORT_ICONS } from './sportIcons';

const emptyWorkout = (sport) => ({ date: toDay(new Date()), sport, type: '', distance: '', duration: '', rpe: 5, notes: '' });

const SportPicker = ({ value, onChange }) => (
  <div role="group" aria-label="Sport" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
    {SPORTS.map((sport) => {
      const { icon: Icon } = SPORT_ICONS[sport];
      const chosen = sport === value;
      return (
        <button
          key={sport}
          type="button"
          aria-pressed={chosen}
          onClick={() => onChange(sport)}
          className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border px-2 text-sm font-semibold ${chosen ? 'border-accent bg-accent/10 text-accent' : 'border-line text-muted hover:bg-raised hover:text-ink'}`}
        >
          <Icon size={18} aria-hidden="true" /> {sport}
        </button>
      );
    })}
  </div>
);

const LoadPreview = ({ sport, distance, duration, rpe }) => (
  <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-raised p-4">
    <div>
      <p className="text-sm font-semibold text-ink">Training load</p>
      <p className="text-xs text-muted">{LOAD_FORMULAS[sport]}</p>
    </div>
    <p className="text-3xl font-bold text-accent">{calculateTrainingLoad(sport, Number(distance), duration, Number(rpe)) || 0}</p>
  </div>
);

/** Adds a workout, or edits the one it is given. onSave must reject when saving fails. */
export const WorkoutForm = ({ workout, submitLabel, onSave }) => {
  const [result, setResult] = useState(null); // { ok, message }

  const save = async (values, { resetForm }) => {
    setResult(null);
    try {
      await onSave(values);
      if (workout) return;
      resetForm({ values: emptyWorkout(values.sport) });
      setResult({ ok: true, message: 'Workout saved.' });
    } catch (message) {
      setResult({ ok: false, message });
    }
  };

  return (
    <Formik
      initialValues={workout ? { ...workout, type: workout.type ?? '', notes: workout.notes ?? '' } : emptyWorkout('Running')}
      validationSchema={WorkoutSchema}
      onSubmit={save}
    >
      {({ values, setFieldValue, isSubmitting }) => (
        <Form className="space-y-5">
          <SportPicker value={values.sport} onChange={(sport) => setFieldValue('sport', sport)} />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField name="date" label="Date" type="date" />
            <FormField name="type" label="Workout type" as="select">
              <option value="">No type</option>
              {[...new Set([...WORKOUT_TYPES, workout?.type])].filter(Boolean).map((type) => <option key={type}>{type}</option>)}
            </FormField>
            {values.sport !== 'Strength Training' && (
              <FormField name="distance" label={`Distance (${distanceUnit(values.sport)})`} type="number" inputMode="decimal" min="0" step="any" />
            )}
            <DurationField name="duration" label="Duration" />
          </div>
          <EffortField name="rpe" />
          <FormField name="notes" label="Notes" as="textarea" placeholder="How did it feel?" />
          <LoadPreview {...values} />
          {result && (
            <p role={result.ok ? 'status' : 'alert'} className={`text-sm font-medium ${result.ok ? 'text-success' : 'text-danger'}`}>{result.message}</p>
          )}
          <Button type="submit" disabled={isSubmitting} className="w-full sm:w-auto">
            <Save size={18} aria-hidden="true" /> {submitLabel}
          </Button>
        </Form>
      )}
    </Formik>
  );
};
